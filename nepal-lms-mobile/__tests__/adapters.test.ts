import { mapAnnouncement, mapAuthUser, mapCatalogueCourse, mapClassSession, mapDashboard, mapEnrollment } from '@/lib/data/adapters';
import type {
  ApiAnnouncement,
  ApiAuthUser,
  ApiCatalogueCourse,
  ApiClassSession,
  ApiDashboard,
  ApiEnrollment,
} from '@/lib/data/api-dtos';

describe('mapAuthUser', () => {
  it('camelCases fields and resolves a relative avatar URL against API_BASE_URL', () => {
    const apiUser: ApiAuthUser = {
      id: '1',
      name: 'Jane Student',
      email: 'jane@example.com',
      mobile: '9800000000',
      student_code: 'STU-1',
      avatar_url: '/storage/avatars/1.jpg',
      status: 'active',
    };

    const user = mapAuthUser(apiUser);

    expect(user.studentCode).toBe('STU-1');
    expect(user.avatarUrl).toMatch(/\/storage\/avatars\/1\.jpg$/);
  });

  it('leaves a null avatar_url as undefined rather than an empty string', () => {
    const apiUser: ApiAuthUser = {
      id: '2',
      name: 'No Avatar',
      email: null,
      mobile: null,
      student_code: null,
      avatar_url: null,
      status: 'active',
    };

    expect(mapAuthUser(apiUser).avatarUrl).toBeUndefined();
  });

  it('passes an already-absolute avatar URL through unchanged', () => {
    const apiUser: ApiAuthUser = {
      id: '3',
      name: 'CDN Avatar',
      email: null,
      mobile: null,
      student_code: null,
      avatar_url: 'https://cdn.example.com/a.jpg',
      status: 'active',
    };

    expect(mapAuthUser(apiUser).avatarUrl).toBe('https://cdn.example.com/a.jpg');
  });
});

const apiEnrollment: ApiEnrollment = {
  id: 'enr-1',
  status: 'active',
  course: { id: 'c-1', slug: 'algebra-1', title: 'Algebra I', short_title: 'Algebra', thumbnail_url: '/storage/c1.jpg' },
  batch: {
    id: 'b-1',
    title: 'Morning Batch',
    status: 'open',
    schedule_summary: 'Mon/Wed 6pm',
    access_until: '2026-12-31T00:00:00Z',
    teacher_names: ['Ms. Rai'],
  },
  access_end_at: '2026-12-31T00:00:00Z',
  progress: { attendance_percent: 80, recording_percent: 50, test_percent: 60, syllabus_percent: 70, overall_percent: 65 },
  next_action: 'Watch recording',
};

const apiClassSession: ApiClassSession = {
  id: 'sess-1',
  enrollment_id: 'enr-1',
  topic: 'Chapter 3',
  course_title: 'Algebra I',
  batch_title: 'Morning Batch',
  teacher_name: 'Ms. Rai',
  status: 'scheduled',
  starts_at: '2026-09-13T10:00:00Z',
  ends_at: '2026-09-13T11:00:00Z',
  join_available: false,
  action_reason: 'Opens 10 minutes before start',
};

describe('mapEnrollment', () => {
  it('camelCases the nested course/batch/progress shapes and resolves the thumbnail URL', () => {
    const mapped = mapEnrollment(apiEnrollment);
    expect(mapped.course.thumbnailUrl).toMatch(/\/storage\/c1\.jpg$/);
    expect(mapped.batch.teacherNames).toEqual(['Ms. Rai']);
    expect(mapped.progress.overallPercent).toBe(65);
    expect(mapped.nextAction).toBe('Watch recording');
  });

  it('defaults a missing next_action to null (the single-enrollment detail endpoint may omit it)', () => {
    const { next_action, ...withoutNextAction } = apiEnrollment;
    void next_action;
    expect(mapEnrollment(withoutNextAction as ApiEnrollment).nextAction).toBeNull();
  });
});

describe('mapClassSession', () => {
  it('camelCases every field 1:1', () => {
    expect(mapClassSession(apiClassSession)).toEqual({
      id: 'sess-1',
      enrollmentId: 'enr-1',
      topic: 'Chapter 3',
      courseTitle: 'Algebra I',
      batchTitle: 'Morning Batch',
      teacherName: 'Ms. Rai',
      status: 'scheduled',
      startsAt: '2026-09-13T10:00:00Z',
      endsAt: '2026-09-13T11:00:00Z',
      joinAvailable: false,
      actionReason: 'Opens 10 minutes before start',
    });
  });
});

describe('mapAnnouncement', () => {
  it('camelCases every field 1:1, including the read flag', () => {
    const api: ApiAnnouncement = {
      id: 'a-1',
      title: 'Holiday notice',
      summary: 'Classes suspended Friday',
      body: null,
      course_title: 'Algebra I',
      published_at: '2026-09-01T00:00:00Z',
      pinned: true,
      read: false,
      href: null,
    };
    expect(mapAnnouncement(api)).toEqual({
      id: 'a-1',
      title: 'Holiday notice',
      summary: 'Classes suspended Friday',
      body: null,
      courseTitle: 'Algebra I',
      publishedAt: '2026-09-01T00:00:00Z',
      pinned: true,
      read: false,
      href: null,
    });
  });
});

describe('mapDashboard', () => {
  it('maps every nested section and passes payment_review_count through unchanged', () => {
    const api: ApiDashboard = {
      next_class: apiClassSession,
      active_courses: [apiEnrollment],
      upcoming_tests: [],
      announcements: [],
      continue_recording: null,
      payment_review_count: 2,
    };

    const mapped = mapDashboard(api);

    expect(mapped.paymentReviewCount).toBe(2);
    expect(mapped.activeCourses).toHaveLength(1);
    expect(mapped.activeCourses[0]?.id).toBe('enr-1');
    expect(mapped.nextClass?.id).toBe('sess-1');
    expect(mapped.continueRecording).toBeNull();
  });

  it('maps a null next_class / continue_recording to null, not undefined', () => {
    const api: ApiDashboard = {
      next_class: null,
      active_courses: [],
      upcoming_tests: [],
      announcements: [],
      continue_recording: null,
      payment_review_count: 0,
    };
    const mapped = mapDashboard(api);
    expect(mapped.nextClass).toBeNull();
    expect(mapped.continueRecording).toBeNull();
    expect(mapped.activeCourses).toEqual([]);
  });
});

describe('mapCatalogueCourse', () => {
  it('camelCases fields and resolves the thumbnail URL, including nested batches', () => {
    const api: ApiCatalogueCourse = {
      id: 'cc-1',
      slug: 'physics-101',
      title: 'Physics 101',
      short_title: 'Physics',
      short_description: 'Intro physics',
      description: null,
      category: { id: 'cat-1', name: 'Science' },
      thumbnail_url: '/storage/physics.jpg',
      access_type: 'free',
      starting_price_npr: 0,
      original_price_npr: null,
      published: true,
      features: ['Live classes'],
      modules_count: 5,
      lessons_count: 40,
      batches: [
        {
          id: 'batch-1',
          title: 'Batch A',
          status: 'open',
          start_at: '2026-10-01T00:00:00Z',
          access_until: null,
          schedule_summary: 'Sun 5pm',
          price_npr: 0,
          capacity: 30,
          teacher_names: ['Mr. Shah'],
        },
      ],
      teacher: { id: 't-1', name: 'Mr. Shah', slug: 'mr-shah' },
    };

    const mapped = mapCatalogueCourse(api);
    expect(mapped.thumbnailUrl).toMatch(/\/storage\/physics\.jpg$/);
    expect(mapped.accessType).toBe('free');
    expect(mapped.batches[0]?.teacherNames).toEqual(['Mr. Shah']);
    expect(mapped.category).toEqual({ id: 'cat-1', name: 'Science' });
  });
});
