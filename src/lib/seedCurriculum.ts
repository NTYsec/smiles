import {
  doc,
  writeBatch,
  serverTimestamp,
  getDocs,
  collection,
  limit,
  query,
} from 'firebase/firestore';
import { db } from '../firebase';
import { OperationType, handleFirestoreError } from './firestoreErrors';

const SEED_COURSES = [
  {
    id: 'eie-101',
    code: 'EIE 101',
    title: 'Foundations of Electrical Circuits & Instrumentation',
    level: '100 Level',
    semester: 'First Semester',
    units: 3,
    instructor: 'Dr. Samuel Adeyemi',
    description:
      'Introduction to SI electrical units, DC resistive networks, Kirchhoff laws, nodal and mesh analysis, and laboratory oscilloscope instrumentation.',
    status: 'active',
  },
  {
    id: 'eee-204',
    code: 'EEE 204',
    title: 'Network Analysis & Signal Transforms',
    level: '200 Level',
    semester: 'Second Semester',
    units: 3,
    instructor: 'Engr. Clara Okafor',
    description:
      'Transient response of first- and second-order RLC networks, Laplace transforms, two-port parameters, and sinusoidal steady-state phasor analysis.',
    status: 'active',
  },
  {
    id: 'eee-301',
    code: 'EEE 301',
    title: 'Electromagnetic Field Theory & Waves',
    level: '300 Level',
    semester: 'First Semester',
    units: 3,
    instructor: 'Prof. Daniel Mensah',
    description:
      'Vector calculus, electrostatic and magnetostatic fields, Maxwell equations, uniform plane wave propagation, and transmission line theory.',
    status: 'active',
  },
  {
    id: 'eee-305',
    code: 'EEE 305',
    title: 'Analogue Electronics & Amplifier Design',
    level: '300 Level',
    semester: 'First Semester',
    units: 3,
    instructor: 'Dr. Grace Nwosu',
    description:
      'BJT and MOSFET biasing, small-signal hybrid-pi modeling, frequency response of multistage amplifiers, and operational amplifier feedback.',
    status: 'active',
  },
  {
    id: 'eie-411',
    code: 'EIE 411',
    title: 'Control Systems Engineering',
    level: '400 Level',
    semester: 'First Semester',
    units: 3,
    instructor: 'Prof. Ibrahim Bello',
    description:
      'Mathematical modeling of physical systems, time-domain performance, Routh-Hurwitz stability, root locus, Bode plots, and state-space control.',
    status: 'active',
  },
  {
    id: 'eie-412',
    code: 'EIE 412',
    title: 'Digital Signal Processing',
    level: '400 Level',
    semester: 'Second Semester',
    units: 3,
    instructor: 'Dr. Evelyn Zhang',
    description:
      'Discrete-time LTI systems, sampling theorem, Z-transform, DFT and radix-2 FFT algorithms, and FIR/IIR digital filter synthesis.',
    status: 'active',
  },
  {
    id: 'eie-502',
    code: 'EIE 502',
    title: 'Power System Analysis & Grid Stability',
    level: '500 Level',
    semester: 'First Semester',
    units: 4,
    instructor: 'Prof. Kofi Boateng',
    description:
      'Per-unit modeling, bus admittance matrices, Newton-Raphson load flow studies, symmetrical fault calculations, and transient stability.',
    status: 'active',
  },
] as const;

const SEED_MATERIALS = [
  {
    id: 'mat-eee301-notes',
    title: 'Module 1–4: Maxwell Equations & Plane Wave Propagation',
    description:
      'Comprehensive lecture notes covering Gauss law, Ampere circuital law, displacement current density, and wave equations in lossless and lossy media.',
    courseId: 'eee-301',
    courseCode: 'EEE 301',
    courseTitle: 'Electromagnetic Field Theory & Waves',
    level: '300 Level',
    semester: 'First Semester',
    category: 'Lecture Notes',
    examYear: '',
    fileName: 'EEE301_Maxwell_Equations_Lecture_Notes.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2480,
    fileId: 'sample_eee301_notes.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eee301-past-2024',
    title: 'EEE 301 Final Examination Paper (2024/2025)',
    description:
      'Official past examination paper with six structured problems on electrostatics, seawater attenuation, and standing wave ratio calculations.',
    courseId: 'eee-301',
    courseCode: 'EEE 301',
    courseTitle: 'Electromagnetic Field Theory & Waves',
    level: '300 Level',
    semester: 'First Semester',
    category: 'Past Examination Questions',
    examYear: '2024/2025',
    fileName: 'EEE301_Past_Exam_2024_2025.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2390,
    fileId: 'sample_eee301_past_2024.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eie412-mid-2025',
    title: 'DSP Mid-Semester Assessment & Solution Rubric',
    description:
      '90-minute mid-semester test covering discrete convolution, Z-transform ROC analysis, and 4-point radix-2 FFT butterfly computation.',
    courseId: 'eie-412',
    courseCode: 'EIE 412',
    courseTitle: 'Digital Signal Processing',
    level: '400 Level',
    semester: 'Second Semester',
    category: 'Mid-Semester Examination Questions',
    examYear: '2024/2025',
    fileName: 'EIE412_Mid_Semester_2025.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2340,
    fileId: 'sample_eie412_mid_2025.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eee204-guide',
    title: 'Worked Tutorial: Second-Order RLC Laplace Transient Analysis',
    description:
      'Step-by-step study guide illustrating s-domain impedance transformation, damping ratio classification, and inverse Laplace time-domain solutions.',
    courseId: 'eee-204',
    courseCode: 'EEE 204',
    courseTitle: 'Network Analysis & Signal Transforms',
    level: '200 Level',
    semester: 'Second Semester',
    category: 'Tutorials and Study Guides',
    examYear: '',
    fileName: 'EEE204_RLC_Laplace_Study_Guide.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2210,
    fileId: 'sample_eee204_guide.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eie502-notes',
    title: 'Newton-Raphson Load Flow & Equal-Area Stability Notes',
    description:
      'Senior-level lecture handout detailing bus admittance matrix construction, Jacobian matrix partitioning, and critical clearing angle analysis.',
    courseId: 'eie-502',
    courseCode: 'EIE 502',
    courseTitle: 'Power System Analysis & Grid Stability',
    level: '500 Level',
    semester: 'First Semester',
    category: 'Lecture Notes',
    examYear: '',
    fileName: 'EIE502_Load_Flow_Stability_Notes.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2290,
    fileId: 'sample_eie502_notes.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eee305-assign2',
    title: 'Problem Set 2: NMOS Common-Source Amplifier Design',
    description:
      'Design specification and SPICE verification requirements for Week 7 analogue electronics coursework.',
    courseId: 'eee-305',
    courseCode: 'EEE 305',
    courseTitle: 'Analogue Electronics & Amplifier Design',
    level: '300 Level',
    semester: 'First Semester',
    category: 'Assignments',
    examYear: '',
    fileName: 'EEE305_Problem_Set_2_MOSFET.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2150,
    fileId: 'sample_eee305_assignment.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eie101-notes',
    title: 'Week 1–3: Kirchhoff Laws & Resistive Network Theorems',
    description:
      'Introductory lecture packet for 100-level students covering passive sign convention, KCL/KVL, and systematic nodal equations.',
    courseId: 'eie-101',
    courseCode: 'EIE 101',
    courseTitle: 'Foundations of Electrical Circuits & Instrumentation',
    level: '100 Level',
    semester: 'First Semester',
    category: 'Lecture Notes',
    examYear: '',
    fileName: 'EIE101_Circuits_Foundations.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2040,
    fileId: 'sample_eie101_notes.pdf',
    isPublished: true,
  },
  {
    id: 'mat-eie411-past-2023',
    title: 'Control Systems Past Questions (2023/2024 Session)',
    description:
      'Previous semester final examination paper featuring Routh-Hurwitz arrays, root locus sketching, and state-space controllability tests.',
    courseId: 'eie-411',
    courseCode: 'EIE 411',
    courseTitle: 'Control Systems Engineering',
    level: '400 Level',
    semester: 'First Semester',
    category: 'Past Examination Questions',
    examYear: '2023/2024',
    fileName: 'EIE411_Control_Systems_2023_2024.pdf',
    fileExtension: 'pdf',
    fileMimeType: 'application/pdf',
    fileSizeBytes: 2080,
    fileId: 'sample_eie411_past_2023.pdf',
    isPublished: true,
  },
] as const;

const SEED_ANNOUNCEMENTS = [
  {
    id: 'ann-midsem-schedule',
    title: 'Mid-Semester Examination Timetable & Calculator Guidelines',
    body: 'Mid-semester examinations for 200L–500L EIE courses commence on Monday, Week 8. Only non-programmable scientific calculators are permitted inside examination halls. Review the uploaded mid-semester past questions for each course prior to your scheduled sitting.',
    category: 'Examination Update',
    targetLevel: 'All Levels',
    isPinned: true,
    isPublished: true,
  },
  {
    id: 'ann-lab-safety',
    title: 'High-Voltage & Power Systems Laboratory Safety Briefing',
    body: 'All 400L and 500L students enrolled in EIE 502 and power lab modules must complete the mandatory isolation-transformer safety orientation before Thursday 14:00 in Lab B-204.',
    category: 'Laboratory & Practical',
    targetLevel: '500 Level',
    isPinned: false,
    isPublished: true,
  },
  {
    id: 'ann-eee301-tutorial',
    title: 'EEE 301 Additional Problem Solving Clinic',
    body: 'Prof. Daniel Mensah will host an extra tutorial clinic covering wave impedance and Smith chart matching every Friday at 15:00 in Lecture Theatre EIE-1.',
    category: 'Academic Notice',
    targetLevel: '300 Level',
    isPinned: false,
    isPublished: true,
  },
] as const;

let seedInFlight: Promise<boolean> | null = null;

export async function seedCurriculumIfEmpty(
  adminUid: string,
  adminName: string,
  force = false
): Promise<boolean> {
  if (seedInFlight) {
    return seedInFlight;
  }

  const run = async (): Promise<boolean> => {
    if (!force) {
      if (typeof window !== 'undefined' && localStorage.getItem('eie_learn_seeded_v1') === '1') {
        return false;
      }
      try {
        const existingSnap = await getDocs(query(collection(db, 'courses'), limit(1)));
        if (!existingSnap.empty) {
          if (typeof window !== 'undefined') {
            localStorage.setItem('eie_learn_seeded_v1', '1');
          }
          return false;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'courses');
      }
    }

    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const course of SEED_COURSES) {
        batch.set(doc(db, 'courses', course.id), {
          code: course.code,
          title: course.title,
          level: course.level,
          semester: course.semester,
          units: course.units,
          instructor: course.instructor,
          description: course.description,
          status: course.status,
          createdBy: adminUid,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const mat of SEED_MATERIALS) {
        batch.set(doc(db, 'materials', mat.id), {
          title: mat.title,
          description: mat.description,
          courseId: mat.courseId,
          courseCode: mat.courseCode,
          courseTitle: mat.courseTitle,
          level: mat.level,
          semester: mat.semester,
          category: mat.category,
          examYear: mat.examYear,
          fileName: mat.fileName,
          fileExtension: mat.fileExtension,
          fileMimeType: mat.fileMimeType,
          fileSizeBytes: mat.fileSizeBytes,
          fileId: mat.fileId,
          isPublished: mat.isPublished,
          uploadedBy: adminUid,
          uploadedByName: adminName,
          createdAt: now,
          updatedAt: now,
        });
      }

      for (const ann of SEED_ANNOUNCEMENTS) {
        batch.set(doc(db, 'announcements', ann.id), {
          title: ann.title,
          body: ann.body,
          category: ann.category,
          targetLevel: ann.targetLevel,
          isPinned: ann.isPinned,
          isPublished: ann.isPublished,
          authorId: adminUid,
          authorName: adminName,
          createdAt: now,
          updatedAt: now,
        });
      }

      batch.set(doc(db, 'activities', `seed_${Date.now()}`), {
        action: 'course_created',
        summary: 'Initialized EIE departmental curriculum, sample lecture notes, past exams, and announcements.',
        actorId: adminUid,
        actorName: adminName,
        targetType: 'course',
        targetId: 'eie-101',
        createdAt: now,
      });

      await batch.commit();
      if (typeof window !== 'undefined') {
        localStorage.setItem('eie_learn_seeded_v1', '1');
      }
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'courses');
    }
  };

  seedInFlight = run().finally(() => {
    seedInFlight = null;
  });
  return seedInFlight;
}
