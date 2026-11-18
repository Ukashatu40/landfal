import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import * as crypto from 'crypto';

import { User } from '../../user/entities/user.entity';
import { Role } from '../../user/entities/role.entity';
import { Category } from '../../blogs/entities/category.entity';
import { Tag } from '../../blogs/entities/tag.entity';
import { Post } from '../../blogs/entities/post.entity';
import { PostCategory } from '../../blogs/entities/post-category.entity';
import { PostTag } from '../../blogs/entities/post-tag.entity';
import { Comment } from '../../blogs/entities/comment.entity';
import { PostLike } from '../../blogs/entities/post-like.entity';
import { SavedPost } from '../../blogs/entities/saved-post.entity';
import { CommentReaction } from '../../blogs/entities/comment-reaction.entity';
import { CommentReport } from '../../blogs/entities/comment-report.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { PostStatus } from '../../blogs/enums/blog.enums';

export class BlogSeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'BlogSeeder wipes blog data and must never run in production.',
      );
    }

    const userRepo = dataSource.getRepository(User);
    const roleRepo = dataSource.getRepository(Role);
    const categoryRepo = dataSource.getRepository(Category);
    const tagRepo = dataSource.getRepository(Tag);
    const postRepo = dataSource.getRepository(Post);
    const postCategoryRepo = dataSource.getRepository(PostCategory);
    const postTagRepo = dataSource.getRepository(PostTag);
    const commentRepo = dataSource.getRepository(Comment);
    const postLikeRepo = dataSource.getRepository(PostLike);
    const savedPostRepo = dataSource.getRepository(SavedPost);
    const commentReactionRepo = dataSource.getRepository(CommentReaction);
    const commentReportRepo = dataSource.getRepository(CommentReport);

    // 0. Look the role up by name — ids are assigned by the database.
    let editorRole = await roleRepo.findOne({
      where: { name: UserRole.CONTENT_ADMIN },
    });
    if (!editorRole) {
      editorRole = await roleRepo.save(
        roleRepo.create({
          name: UserRole.CONTENT_ADMIN,
          description: 'Publishes schools, programs, scholarships and articles',
        }),
      );
    }

    // 1. A byline for the sample articles. Random password: a display account, not a login.
    const email = 'journal.desk@example.test';
    let author = await userRepo.findOne({ where: { email } });
    if (!author) {
      author = await userRepo.save(
        userRepo.create({
          email,
          password: `Aa1!${crypto.randomBytes(12).toString('hex')}`,
          firstName: 'Journal',
          lastName: 'Desk',
          role: editorRole,
          isActive: true,
        }),
      );
    }

    // 2. Clear existing blog data (development only; guarded above).
    console.log('Clearing existing blog data...');
    for (const repo of [
      commentReportRepo,
      commentReactionRepo,
      postLikeRepo,
      savedPostRepo,
      postTagRepo,
      postCategoryRepo,
      commentRepo,
      tagRepo,
      postRepo,
      categoryRepo,
    ]) {
      await repo.createQueryBuilder().delete().execute();
    }

    console.log('Seeding categories and tags...');
    const [guides, funding] = await categoryRepo.save([
      categoryRepo.create({
        name: 'Guides',
        slug: 'guides',
        description: 'Step-by-step help with applications',
        created_by: author.id,
      }),
      categoryRepo.create({
        name: 'Funding',
        slug: 'funding',
        description: 'Scholarships, fees and budgeting',
        created_by: author.id,
      }),
    ]);
    const [docsTag, scholarshipTag, visaTag] = await tagRepo.save([
      tagRepo.create({ name: 'Documents', slug: 'documents' }),
      tagRepo.create({ name: 'Scholarships', slug: 'scholarships' }),
      tagRepo.create({ name: 'Visas', slug: 'visas' }),
    ]);

    console.log('Seeding articles...');
    const day = 24 * 60 * 60 * 1000;
    const articles = [
      {
        title: 'The documents almost every application asks for',
        slug: 'documents-every-application-asks-for',
        excerpt:
          'Gather these once, keep clean scans, and most applications become a matter of picking files.',
        ago: 2,
        category: guides,
        tags: [docsTag],
        content: `Most programs ask for the same handful of documents. Collect them before you start an application and the application itself becomes a matter of choosing files rather than chasing paperwork.

## Passport
Your passport should be valid for at least six months beyond the date you expect to arrive. Scan the photo page in colour, flat and uncropped, so every corner and the machine-readable lines at the bottom are visible.

## Transcripts and certificates
Ask your school for official transcripts early: some take weeks. If they are not in English, you will usually need a certified translation alongside the original. Upload both as separate files and name them clearly.

## A CV and a statement of purpose
Keep your CV to two pages and lead with education. Your statement of purpose should explain why this program, why now, and what you will do with it. Write a new opening paragraph for each program; reviewers notice a generic letter.

## Language test results
If you studied in a language other than the program's, you will likely need a recent IELTS, TOEFL or equivalent score. Check each program's minimum and how old a result may be.

## Before you upload
Use PDF where you can, keep each file under the upload limit, and make sure scans are legible at normal zoom. A rejected document costs you days; a careful scan costs you minutes.`,
      },
      {
        title: 'How to read a scholarship listing before you apply',
        slug: 'how-to-read-a-scholarship-listing',
        excerpt:
          'Full or partial, who is eligible, and which programs it covers: the three questions to answer first.',
        ago: 5,
        category: funding,
        tags: [scholarshipTag],
        content: `A scholarship listing can look generous and still not be for you. Answer three questions before you spend an evening on an essay.

## What does it actually cover?
Full funding usually means tuition plus a living allowance, sometimes flights and insurance. Partial funding might cover a fixed amount or a percentage of tuition. Work out what you would still need to pay, and whether you can.

## Are you eligible?
Read the nationality, degree level and academic requirements line by line. If a listing says it is for graduates of a particular region or field, it means it.

## Which programs does it apply to?
Many scholarships are tied to specific programs. On this site, a scholarship that does not fit the program you picked is shown but cannot be selected, so you never apply with a mismatch by accident.

## Mind the deadline
Scholarship deadlines often fall earlier than program deadlines. Put both in your calendar, and aim to submit a week early.`,
      },
      {
        title: 'From offer letter to visa appointment',
        slug: 'from-offer-letter-to-visa-appointment',
        excerpt:
          'What usually happens after you are accepted, and the order to do it in.',
        ago: 9,
        category: guides,
        tags: [visaTag, docsTag],
        content: `An offer is the start of a second, shorter checklist. The details differ by country, so always confirm them with the official immigration website of the country you are going to.

## Accept the offer and pay any deposit
Many schools ask for a deposit to hold your place. Pay it through the channel the school names, keep the receipt, and wait for written confirmation.

## Get your enrolment confirmation
Most student visas need an official confirmation from the school, with a reference number. You cannot usually book a visa appointment without it.

## Prove you can support yourself
Expect to show bank statements or a sponsor letter covering tuition and living costs for at least the first year. Some countries require the money to have been in the account for a set period.

## Book the appointment early
Visa appointments can be booked out for weeks in busy months. Book as soon as you have the documents, and bring originals and copies of everything you uploaded.`,
      },
    ];

    for (const a of articles) {
      const publishedAt = new Date(Date.now() - a.ago * day);
      const post = await postRepo.save(
        postRepo.create({
          title: a.title,
          slug: a.slug,
          seo_meta_description: a.excerpt,
          content: a.content,
          author_id: author.id,
          status: PostStatus.PUBLISHED,
          published_at: publishedAt,
          is_featured: a.ago === 2,
        }),
      );
      await postCategoryRepo.save(
        postCategoryRepo.create({
          post_id: post.id,
          category_id: a.category.id,
        }),
      );
      await postTagRepo.save(
        a.tags.map((t) =>
          postTagRepo.create({ post_id: post.id, tag_id: t.id }),
        ),
      );
    }

    console.log('✅ Sample journal articles seeded.');
  }
}
