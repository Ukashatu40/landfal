import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Post } from '../entities/post.entity';
import { PostCategory } from '../entities/post-category.entity';
import { PostTag } from '../entities/post-tag.entity';
import { generateSlug } from '../../common/utils/slug.util';
import { Brackets, LessThanOrEqual, Repository } from 'typeorm';
import { PostStatus } from '../enums/blog.enums';
import { PublishPostDto } from './dto/publish-post.dto';
import { PostQueryDto } from './dto/post-query.dto';
import { AllPostsResponse } from './interfaces/interfaces';
import { User } from '../../user/entities/user.entity';
import { UserRole } from '../../common/enums/user-role.enum';

/** Roles that manage blog content and may therefore see unpublished posts. */
const CONTENT_STAFF: string[] = [
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN,
  UserRole.CONTENT_ADMIN,
];

/** Only these author columns are ever exposed on a post. */
const PUBLIC_AUTHOR_FIELDS = [
  'author.id',
  'author.firstName',
  'author.lastName',
];

const SCHEDULER_INTERVAL_MS = 60_000;

@Injectable()
export class PostsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PostsService.name);
  private schedulerTimer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,

    @InjectRepository(PostCategory)
    private readonly postCategoryRepository: Repository<PostCategory>,

    @InjectRepository(PostTag)
    private readonly postTagRepository: Repository<PostTag>,
  ) {}

  // Scheduled posts have no other trigger, so poll for ones that have come
  // due. The UPDATE is conditional, which keeps multiple instances safe.
  onModuleInit() {
    this.schedulerTimer = setInterval(() => {
      this.publishDueScheduledPosts().catch((err) =>
        this.logger.error(`Scheduled publishing failed: ${err.message}`),
      );
    }, SCHEDULER_INTERVAL_MS);
    this.schedulerTimer.unref();
  }

  onModuleDestroy() {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
  }

  async publishDueScheduledPosts(): Promise<number> {
    const now = new Date();
    const result = await this.postRepository.update(
      { status: PostStatus.SCHEDULED, scheduled_at: LessThanOrEqual(now) },
      { status: PostStatus.PUBLISHED, published_at: now, scheduled_at: null },
    );
    if (result.affected) {
      this.logger.log(`Published ${result.affected} scheduled post(s).`);
    }
    return result.affected ?? 0;
  }

  private isContentStaff(viewer?: Pick<User, 'role'> | null): boolean {
    return !!viewer && CONTENT_STAFF.includes(viewer.role?.name);
  }

  async create(createPostDto: CreatePostDto, authorId: number): Promise<Post> {
    const {
      category_ids,
      tag_ids,
      slug: requestedSlug,
      ...fields
    } = createPostDto;

    const slug = await this.uniqueSlug(requestedSlug || createPostDto.title);

    const post = this.postRepository.create({
      ...fields,
      slug,
      author_id: authorId,
    });
    if (post.status === PostStatus.PUBLISHED && !post.published_at) {
      post.published_at = new Date();
    }

    const saved = await this.postRepository.save(post);
    await this.setTaxonomy(saved.id, category_ids, tag_ids);
    return this.findOneById(saved.id);
  }

  /** A slug nobody else (including soft-deleted posts) is using. */
  private async uniqueSlug(
    source: string,
    excludeId?: string,
  ): Promise<string> {
    const base = generateSlug(source) || 'post';
    let candidate = base;
    for (let n = 2; ; n++) {
      const clash = await this.postRepository.findOne({
        where: { slug: candidate },
        withDeleted: true,
        select: ['id'],
      });
      if (!clash || clash.id === excludeId) return candidate;
      candidate = `${base}-${n}`;
    }
  }

  /** Replaces a post's categories/tags when the caller supplied them. */
  private async setTaxonomy(
    postId: string,
    categoryIds?: string[],
    tagIds?: string[],
  ): Promise<void> {
    if (categoryIds) {
      await this.postCategoryRepository.delete({ post_id: postId });
      if (categoryIds.length) {
        await this.postCategoryRepository.insert(
          [...new Set(categoryIds)].map((category_id) => ({
            post_id: postId,
            category_id,
          })),
        );
      }
    }
    if (tagIds) {
      await this.postTagRepository.delete({ post_id: postId });
      if (tagIds.length) {
        await this.postTagRepository.insert(
          [...new Set(tagIds)].map((tag_id) => ({ post_id: postId, tag_id })),
        );
      }
    }
  }

  async findAllPosts(
    query: PostQueryDto,
    viewer?: User | null,
  ): Promise<AllPostsResponse> {
    const {
      status,
      author_id,
      category_slug,
      tag_slug,
      search,
      page = 1,
      limit = 10,
      sort = 'latest',
    } = query;

    const qb = this.postRepository
      .createQueryBuilder('post')
      .leftJoin('post.author', 'author')
      .addSelect(PUBLIC_AUTHOR_FIELDS)
      .leftJoinAndSelect('post.postCategories', 'pc')
      .leftJoinAndSelect('pc.category', 'category')
      .leftJoinAndSelect('post.postTags', 'pt')
      .leftJoinAndSelect('pt.tag', 'tag');

    // Visitors (and non-staff users) only ever see published posts; content
    // staff may inspect drafts and scheduled posts via the status filter.
    if (this.isContentStaff(viewer)) {
      if (status) qb.andWhere('post.status = :status', { status });
    } else {
      qb.andWhere('post.status = :published', {
        published: PostStatus.PUBLISHED,
      });
    }

    if (author_id) {
      qb.andWhere('post.author_id = :author_id', { author_id });
    }

    if (category_slug) {
      qb.andWhere('category.slug = :category_slug', { category_slug });
    }

    if (tag_slug) {
      qb.andWhere('tag.slug = :tag_slug', { tag_slug });
    }

    if (search) {
      qb.andWhere(
        '(LOWER(post.title) LIKE LOWER(:search) OR LOWER(post.content) LIKE LOWER(:search))',
        {
          search: `%${search}%`,
        },
      );
    }

    if (sort === 'popular') {
      qb.orderBy('post.views_count', 'DESC');
    } else if (sort === 'oldest') {
      qb.orderBy('post.created_at', 'ASC');
    } else {
      qb.orderBy('post.created_at', 'DESC');
    }

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getRelatedPosts(postId: string): Promise<Post[]> {
    const post = await this.postRepository.findOne({
      where: { id: postId },
      relations: [
        'postTags',
        'postTags.tag',
        'postCategories',
        'postCategories.category',
      ],
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const tagIds = post.postTags.map((pt) => pt.tag.id);
    const categoryIds = post.postCategories.map((pc) => pc.category.id);

    const qb = this.postRepository
      .createQueryBuilder('post')
      .leftJoin('post.postTags', 'pt')
      .leftJoin('pt.tag', 'tag')
      .leftJoin('post.postCategories', 'pc')
      .leftJoin('pc.category', 'category')
      .where('post.id != :postId', { postId })
      .andWhere('post.status = :status', { status: PostStatus.PUBLISHED });

    // Related = shares a tag OR a category. The OR must be grouped, otherwise
    // it escapes the "published and not this post" conditions above.
    if (tagIds.length > 0 || categoryIds.length > 0) {
      qb.andWhere(
        new Brackets((related) => {
          if (tagIds.length > 0) {
            related.orWhere('tag.id IN (:...tagIds)', { tagIds });
          }
          if (categoryIds.length > 0) {
            related.orWhere('category.id IN (:...categoryIds)', {
              categoryIds,
            });
          }
        }),
      );
    } else {
      return [];
    }

    qb.orderBy('post.created_at', 'DESC').take(5);

    return qb.getMany();
  }

  async findOne(idOrSlug: string, viewer?: User | null): Promise<Post> {
    const uuidRegex =
      // This is a regular expression used to check if the input is a UUID.
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isUuid = uuidRegex.test(idOrSlug);

    const post = isUuid
      ? await this.findOneById(idOrSlug)
      : await this.findOneBySlug(idOrSlug);

    // Unpublished posts are indistinguishable from missing ones to the public.
    if (post.status !== PostStatus.PUBLISHED && !this.isContentStaff(viewer)) {
      throw new NotFoundException('Post not found');
    }

    await this.incrementViews(post.id);
    return post;
  }

  async findOneById(id: string): Promise<Post> {
    const post = await this.postRepository.findOne({
      where: { id },
      relations: ['postTags', 'postCategories'],
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  async findOneBySlug(slug: string): Promise<Post> {
    const post = await this.postRepository
      .createQueryBuilder('post')
      .leftJoin('post.author', 'author')
      .addSelect(PUBLIC_AUTHOR_FIELDS)
      .leftJoinAndSelect('post.postCategories', 'pc')
      .leftJoinAndSelect('pc.category', 'category')
      .leftJoinAndSelect('post.postTags', 'pt')
      .leftJoinAndSelect('pt.tag', 'tag')
      .where('post.slug = :slug', { slug })
      .getOne();

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  async update(id: string, updatePostDto: UpdatePostDto): Promise<Post> {
    const post = await this.findOneById(id);
    const { category_ids, tag_ids, slug, ...fields } = updatePostDto;

    Object.assign(post, fields);
    // Relations are managed through setTaxonomy, not by assigning the loaded arrays back.
    delete (post as Partial<Post>).postCategories;
    delete (post as Partial<Post>).postTags;
    if (slug && slug !== post.slug)
      post.slug = await this.uniqueSlug(slug, post.id);

    if (post.status === PostStatus.PUBLISHED && !post.published_at) {
      post.published_at = new Date();
    }

    await this.postRepository.save(post);
    await this.setTaxonomy(post.id, category_ids, tag_ids);
    return this.findOneById(post.id);
  }

  async publishPost(id: string, dto: PublishPostDto): Promise<Post> {
    const post = await this.postRepository.findOne({
      where: { id },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    post.status = dto.status;

    if (dto.status === PostStatus.PUBLISHED) {
      post.published_at = new Date();
      post.scheduled_at = null;
    }

    if (dto.status === PostStatus.SCHEDULED && dto.scheduled_at) {
      post.scheduled_at = new Date(dto.scheduled_at);
    }

    return this.postRepository.save(post);
  }

  async remove(id: string): Promise<void> {
    const post = await this.findOneById(id);
    await this.postRepository.remove(post);
  }

  async incrementViews(postId: string): Promise<void> {
    await this.postRepository.increment({ id: postId }, 'views_count', 1);
  }
}
