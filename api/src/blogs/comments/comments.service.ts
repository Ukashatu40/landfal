import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { Comment } from '../entities/comment.entity';
import { Post } from '../entities/post.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CommentStatus, PostStatus } from '../enums/blog.enums';
import { UserRole } from '../../common/enums/user-role.enum';
import { toPublicUser } from '../../common/utils/public-user.util';
import { User } from 'src/user/entities/user.entity';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,

    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
  ) {}

  async createComment(
    postId: string,
    userId: number,
    dto: CreateCommentDto,
  ): Promise<Comment> {
    const post = await this.postRepository.findOne({
      where: { id: postId },
    });

    if (!post || post.status !== PostStatus.PUBLISHED) {
      throw new NotFoundException('Post not found');
    }

    let parent: Comment | null = null;

    if (dto.parent_id) {
      parent = await this.commentRepository.findOne({
        where: { id: dto.parent_id },
        relations: ['post'],
      });

      if (!parent || parent.post?.id !== postId) {
        throw new NotFoundException('Parent comment not found');
      }
    }

    const comment = this.commentRepository.create({
      content: dto.content,
      post,
      user: { id: userId } as unknown as User, // Type assertion to bypass circular dependency
      parent: parent ?? undefined, // Convert null to undefined
      status: CommentStatus.PUBLISHED,
    });

    const saved = await this.commentRepository.save(comment);

    await this.postRepository.increment({ id: postId }, 'comments_count', 1);

    return saved;
  }

  /** Comments are public, so commenters are reduced to their display names. */
  private sanitize(comment: Comment): Comment {
    comment.user = toPublicUser(comment.user) as unknown as User;
    comment.replies?.forEach((reply) => this.sanitize(reply));
    return comment;
  }

  async findCommentsByPost(postId: string): Promise<Comment[]> {
    const comments = await this.commentRepository.find({
      where: {
        post: { id: postId },
        parent_id: IsNull(), // Only fetch top-level comments
        status: CommentStatus.PUBLISHED,
      },
      relations: ['user', 'replies', 'replies.user'],
      order: {
        created_at: 'DESC',
      },
    });

    return comments.map((comment) => {
      // Hidden/removed replies must not appear in the public thread.
      comment.replies = comment.replies?.filter(
        (reply) => reply.status === CommentStatus.PUBLISHED,
      );
      return this.sanitize(comment);
    });
  }

  async findOne(id: string): Promise<Comment> {
    const comment = await this.commentRepository.findOne({
      where: { id, status: CommentStatus.PUBLISHED },
      relations: ['user', 'replies', 'replies.user'],
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    comment.replies = comment.replies?.filter(
      (reply) => reply.status === CommentStatus.PUBLISHED,
    );
    return this.sanitize(comment);
  }

  async update(
    id: string,
    dto: UpdateCommentDto,
    userId: number,
  ): Promise<Comment> {
    const comment = await this.commentRepository.findOne({
      where: { id },
      relations: ['user', 'replies'],
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (Number(comment.user.id) !== Number(userId)) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    Object.assign(comment, dto);
    const saved = await this.commentRepository.save(comment);
    return this.sanitize(saved);
  }

  async remove(id: string, userId: number, userRole: string): Promise<void> {
    const comment = await this.commentRepository.findOne({
      where: { id },
      relations: ['post', 'user'],
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const isOwner = Number(comment.user?.id) === Number(userId);
    const isModerator = [
      UserRole.ADMIN,
      UserRole.SUPER_ADMIN,
      UserRole.CONTENT_ADMIN,
    ].includes(userRole as UserRole);

    if (!isOwner && !isModerator) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    // Replies are removed with their parent (FK cascade), so they leave the
    // post's comment count as well.
    const replyCount = await this.commentRepository.count({
      where: { parent_id: comment.id },
    });

    await this.commentRepository.remove(comment);

    await this.postRepository.decrement(
      { id: comment.post.id },
      'comments_count',
      1 + replyCount,
    );
  }
}
