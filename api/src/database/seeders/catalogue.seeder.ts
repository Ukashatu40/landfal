import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { Country } from '../../scholarship/entities/country.entity';
import { DegreeType } from '../../scholarship/entities/degree-type.entity';
import { FieldOfStudy } from '../../scholarship/entities/field-of-study.entity';
import { Scholarship } from '../../scholarship/entities/scholarship.entity';
import { Program } from '../../programs/entities/program.entity';
import { School } from '../../schools/entities/school.entity';
import { PartnerStatus } from '../../common/enums/partner-status.enum';
import {
  CoverageType,
  CurrencyCode,
  FundingType,
  ScholarshipStatus,
} from '../../scholarship/entities/enums/scholarship.enums';
import { generateSlug } from '../../common/utils/slug.util';

/**
 * Fictional demo catalogue for local development and design review. Every
 * institution and scholarship below is invented. Idempotent: skips anything
 * that already exists by name/title. Never runs in production.
 */
const SCHOOLS = [
  {
    name: 'Northgate University',
    code: 'GB',
    city: 'Leeds',
    ranking: 84,
    partner: true,
    about:
      'A research university with a strong record in data and health sciences.',
  },
  {
    name: 'Maple Ridge Institute of Technology',
    code: 'CA',
    city: 'Waterloo',
    ranking: 112,
    partner: true,
    about:
      'Co-operative education with paid industry placements in every engineering and computing degree.',
  },
  {
    name: 'Rhine Valley University of Applied Sciences',
    code: 'DE',
    city: 'Mannheim',
    ranking: 190,
    partner: false,
    about:
      'Practice-led degrees taught in English, with low tuition for international students.',
  },
  {
    name: 'Southern Cross College',
    code: 'AU',
    city: 'Adelaide',
    ranking: 141,
    partner: true,
    about:
      'Known for public health, marine science and a large international community.',
  },
  {
    name: 'Lakeshore State University',
    code: 'US',
    city: 'Madison',
    ranking: 98,
    partner: false,
    about:
      'A large public university with broad graduate funding for research students.',
  },
  {
    name: 'Aurora Business School',
    code: 'NL',
    city: 'Rotterdam',
    ranking: 76,
    partner: true,
    about:
      'Small cohorts, international faculty and a one-year MSc in management and finance.',
  },
];

const PROGRAMS: [
  school: string,
  name: string,
  degree: string,
  duration: string,
  intakes: string[],
  fee: number,
  cur: CurrencyCode,
  lang: string,
][] = [
  [
    'Northgate University',
    'MSc Data Science',
    'Masters',
    '1 year',
    ['September'],
    24500,
    CurrencyCode.GBP,
    'IELTS 6.5 overall',
  ],
  [
    'Northgate University',
    'MSc Public Health',
    'Masters',
    '1 year',
    ['September', 'January'],
    22800,
    CurrencyCode.GBP,
    'IELTS 6.5 overall',
  ],
  [
    'Northgate University',
    'BSc Computer Science',
    'Undergraduate',
    '3 years',
    ['September'],
    21000,
    CurrencyCode.GBP,
    'IELTS 6.0 overall',
  ],
  [
    'Maple Ridge Institute of Technology',
    'MEng Software Engineering',
    'Masters',
    '2 years',
    ['September', 'January'],
    32000,
    CurrencyCode.CAD,
    'IELTS 6.5 or TOEFL 90',
  ],
  [
    'Maple Ridge Institute of Technology',
    'BSc Computer Engineering (Co-op)',
    'Undergraduate',
    '4 years',
    ['September'],
    38000,
    CurrencyCode.CAD,
    'IELTS 6.5 or TOEFL 90',
  ],
  [
    'Rhine Valley University of Applied Sciences',
    'MSc Renewable Energy Systems',
    'Masters',
    '2 years',
    ['October'],
    3200,
    CurrencyCode.EUR,
    'IELTS 6.0 overall',
  ],
  [
    'Rhine Valley University of Applied Sciences',
    'BEng Mechanical Engineering',
    'Undergraduate',
    '3.5 years',
    ['October', 'March'],
    3200,
    CurrencyCode.EUR,
    'IELTS 6.0 overall',
  ],
  [
    'Southern Cross College',
    'Master of Public Health',
    'Masters',
    '2 years',
    ['February', 'July'],
    41000,
    CurrencyCode.AUD,
    'IELTS 6.5 overall',
  ],
  [
    'Southern Cross College',
    'Diploma in Marine Science',
    'Diploma',
    '1 year',
    ['February'],
    18500,
    CurrencyCode.AUD,
    'IELTS 6.0 overall',
  ],
  [
    'Lakeshore State University',
    'PhD Computer Science',
    'PhD',
    '5 years',
    ['September'],
    0,
    CurrencyCode.USD,
    'TOEFL 100',
  ],
  [
    'Lakeshore State University',
    'MS Statistics',
    'Masters',
    '2 years',
    ['September', 'January'],
    28000,
    CurrencyCode.USD,
    'TOEFL 90',
  ],
  [
    'Aurora Business School',
    'MSc Management',
    'Masters',
    '1 year',
    ['September'],
    21500,
    CurrencyCode.EUR,
    'IELTS 7.0 overall',
  ],
  [
    'Aurora Business School',
    'MSc Finance',
    'Masters',
    '1 year',
    ['September', 'January'],
    23900,
    CurrencyCode.EUR,
    'IELTS 7.0 overall',
  ],
];

const SCHOLARSHIPS = [
  {
    title: 'Harbour Fellowship for African Graduates',
    about:
      'A full-funding fellowship for graduates from sub-Saharan Africa pursuing a master’s degree in data, health or sustainability. Covers tuition, a living stipend and one return flight.',
    elig: 'Citizen of a sub-Saharan African country. First degree with at least a second-class upper or 3.3/4.0. Offer from a participating school.',
    funding: FundingType.FULL,
    cover: [CoverageType.TUITION, CoverageType.LIVING, CoverageType.TRAVEL],
    amount: 38000,
    cur: CurrencyCode.GBP,
    deadline: '2027-01-31',
    status: ScholarshipStatus.OPEN,
    host: ['GB'],
    from: ['NG', 'GH', 'KE', 'ZA'],
    degrees: ['Masters'],
    featured: true,
  },
  {
    title: 'Maple Leaf Entrance Award',
    about:
      'A tuition reduction for international undergraduates admitted to a co-operative engineering or computing degree.',
    elig: 'Admitted full-time international undergraduate. Minimum 85% average in final school year.',
    funding: FundingType.PARTIAL,
    cover: [CoverageType.TUITION],
    amount: 10000,
    cur: CurrencyCode.CAD,
    deadline: '2027-02-15',
    status: ScholarshipStatus.OPEN,
    host: ['CA'],
    from: [],
    degrees: ['Undergraduate'],
    featured: false,
  },
  {
    title: 'Rhine Energy Transition Grant',
    about:
      'Monthly support for master’s students in renewable energy, with a guaranteed paid research assistant placement.',
    elig: 'Bachelor’s degree in engineering or physics. Motivation letter on energy systems.',
    funding: FundingType.PARTIAL,
    cover: [CoverageType.LIVING, CoverageType.STIPEND],
    amount: 9600,
    cur: CurrencyCode.EUR,
    deadline: '2027-03-01',
    status: ScholarshipStatus.OPEN,
    host: ['DE'],
    from: [],
    degrees: ['Masters'],
    featured: true,
  },
  {
    title: 'Southern Cross Global Health Scholarship',
    about:
      'Covers 50% of tuition for public health master’s students with at least two years of work experience.',
    elig: 'Two years of relevant work experience. Strong reference from a current or former supervisor.',
    funding: FundingType.PARTIAL,
    cover: [CoverageType.TUITION],
    amount: 20500,
    cur: CurrencyCode.AUD,
    deadline: '2026-12-10',
    status: ScholarshipStatus.OPEN,
    host: ['AU'],
    from: [],
    degrees: ['Masters'],
    featured: false,
  },
  {
    title: 'Lakeshore Graduate Research Assistantship',
    about:
      'Tuition waiver plus a monthly stipend for PhD students working in funded research groups.',
    elig: 'Admission to a PhD program. Research proposal aligned with a faculty member’s funded project.',
    funding: FundingType.FULL,
    cover: [CoverageType.TUITION, CoverageType.STIPEND, CoverageType.HEALTH],
    amount: 32000,
    cur: CurrencyCode.USD,
    deadline: '2027-01-05',
    status: ScholarshipStatus.UPCOMING,
    host: ['US'],
    from: [],
    degrees: ['PhD'],
    featured: false,
  },
];

export class CatalogueSeeder implements Seeder {
  async run(ds: DataSource): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'CatalogueSeeder is demo data and must never run in production.',
      );
    }

    const countries = new Map(
      (await ds.getRepository(Country).find()).map((c) => [c.code, c]),
    );
    const degrees = new Map(
      (await ds.getRepository(DegreeType).find()).map((d) => [d.name, d]),
    );
    const fields = await ds.getRepository(FieldOfStudy).find({ take: 6 });
    const schoolRepo = ds.getRepository(School);
    const programRepo = ds.getRepository(Program);
    const scholarshipRepo = ds.getRepository(Scholarship);

    const schools = new Map<string, School>();
    for (const s of SCHOOLS) {
      let school = await schoolRepo.findOne({ where: { name: s.name } });
      if (!school) {
        school = await schoolRepo.save(
          schoolRepo.create({
            name: s.name,
            slug: generateSlug(s.name),
            city: s.city,
            description: s.about,
            ranking: s.ranking,
            partnerStatus: s.partner
              ? PartnerStatus.PARTNER
              : PartnerStatus.NON_PARTNER,
            isActive: true,
            country: countries.get(s.code),
          }),
        );
      }
      schools.set(s.name, school);
    }

    const programs: Program[] = [];
    for (const [
      schoolName,
      name,
      degree,
      duration,
      intakes,
      fee,
      currency,
      lang,
    ] of PROGRAMS) {
      const school = schools.get(schoolName);
      let program = await programRepo.findOne({
        where: { courseName: name, school: { id: school.id } },
      });
      if (!program) {
        program = await programRepo.save(
          programRepo.create({
            courseName: name,
            duration,
            intakePeriods: intakes,
            languageRequirements: lang,
            tuitionFee: fee,
            currency,
            applicationDeadline: new Date('2027-03-31'),
            paymentPlanOptions: ['Full upfront', 'Per semester'],
            isActive: true,
            school,
            degreeType: degrees.get(degree),
          }),
        );
      }
      programs.push(program);
    }

    for (const s of SCHOLARSHIPS) {
      if (await scholarshipRepo.findOne({ where: { title: s.title } }))
        continue;
      await scholarshipRepo.save(
        scholarshipRepo.create({
          title: s.title,
          slug: generateSlug(s.title),
          description: s.about,
          eligibility: s.elig,
          fundingType: s.funding,
          coverage: s.cover,
          amount: s.amount,
          currency: s.cur,
          deadline: new Date(s.deadline),
          status: s.status,
          isPublished: true,
          isFeatured: s.featured,
          hostCountries: s.host.map((c) => countries.get(c)).filter(Boolean),
          eligibleCountries: s.from
            .map((c) => countries.get(c))
            .filter(Boolean),
          degreeTypes: s.degrees.map((d) => degrees.get(d)).filter(Boolean),
          fieldsOfStudy: fields.slice(0, 3),
        }),
      );
    }

    console.log(
      `✅ Demo catalogue ready (${schools.size} schools, ${programs.length} programs, ${SCHOLARSHIPS.length} scholarships)`,
    );
  }
}
