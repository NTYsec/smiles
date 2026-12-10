import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf-8')
);

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'bossy2812@gmail.com';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const SAMPLES_DIR = path.resolve(UPLOADS_DIR, 'samples');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(SAMPLES_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'txt',
  'csv',
  'zip',
]);

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
};

function escapePdfText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function buildAcademicPdfBuffer(
  courseCode: string,
  title: string,
  category: string,
  metaLine: string,
  lines: string[]
): Buffer {
  const ops: string[] = [];
  ops.push('BT');
  ops.push('/F2 10 Tf');
  ops.push('54 748 Td');
  ops.push(`(${escapePdfText('DEPARTMENT OF ELECTRICAL & INFORMATION ENGINEERING  |  EIE LEARN')}) Tj`);
  ops.push('0 -24 Td');
  ops.push('/F2 18 Tf');
  ops.push(`(${escapePdfText(`${courseCode}: ${title}`.slice(0, 74))}) Tj`);
  ops.push('0 -20 Td');
  ops.push('/F1 11 Tf');
  ops.push(`(${escapePdfText(`${category}  --  ${metaLine}`)}) Tj`);
  ops.push('0 -14 Td');
  ops.push('ET');
  ops.push('0.82 0.85 0.90 RG 1 w 54 684 m 558 684 l S');

  ops.push('BT');
  ops.push('/F1 10.5 Tf');
  ops.push('54 662 Td');
  let y = 662;
  for (const rawLine of lines) {
    if (y < 70) break;
    const isHeading = rawLine.startsWith('## ');
    if (isHeading) {
      ops.push('/F2 12 Tf');
      ops.push('0 -8 Td');
      ops.push(`(${escapePdfText(rawLine.slice(3))}) Tj`);
      ops.push('/F1 10.5 Tf');
      ops.push('0 -16 Td');
      y -= 24;
    } else if (rawLine.trim() === '') {
      ops.push('0 -10 Td');
      y -= 10;
    } else {
      ops.push(`(${escapePdfText(rawLine)}) Tj`);
      ops.push('0 -15 Td');
      y -= 15;
    }
  }
  ops.push('ET');

  const streamContent = ops.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf-8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}

function ensureSampleDocuments(): void {
  const samples: Array<{
    fileName: string;
    courseCode: string;
    title: string;
    category: string;
    metaLine: string;
    lines: string[];
  }> = [
    {
      fileName: 'sample_eee301_notes.pdf',
      courseCode: 'EEE 301',
      title: 'Electromagnetic Field Theory & Maxwell Equations',
      category: 'Lecture Notes',
      metaLine: '300 Level | First Semester',
      lines: [
        '## 1. Vector Calculus & Electrostatic Foundations',
        'Coulomb law and Gauss law in integral and differential forms establish the relationship',
        'between electric flux density D and volume charge density rho_v: div(D) = rho_v.',
        'For linear, isotropic media, D = epsilon * E where epsilon = epsilon_0 * epsilon_r.',
        '',
        '## 2. Magnetostatics & Ampere Circuital Law',
        'Magnetic flux density B satisfies Gauss law for magnetism: div(B) = 0, confirming',
        'the absence of isolated magnetic monopoles. In steady current regimes, curl(H) = J.',
        '',
        '## 3. Maxwell Equations in Time-Varying Media',
        '1. Faraday Induction Law:      curl(E) = -dB/dt',
        '2. Generalized Ampere Law:     curl(H) = J + dD/dt  (with displacement current dD/dt)',
        '3. Gauss Law (Electric):       div(D)  = rho_v',
        '4. Gauss Law (Magnetic):       div(B)  = 0',
        '',
        '## 4. Uniform Plane Wave Propagation',
        'In source-free lossless dielectrics, wave velocity u = 1 / sqrt(mu * epsilon) and',
        'intrinsic impedance eta = sqrt(mu / epsilon). Review Poynting theorem S = E x H',
        'before next week tutorial session.',
      ],
    },
    {
      fileName: 'sample_eee301_past_2024.pdf',
      courseCode: 'EEE 301',
      title: 'Past Examination Paper (2024/2025 Session)',
      category: 'Past Examination Questions',
      metaLine: '300 Level | First Semester | Time Allowed: 3 Hours',
      lines: [
        '## Examination Instructions',
        'Answer ANY FOUR (4) questions out of SIX (6). All questions carry equal marks (25 marks).',
        'Assume free-space permittivity e0 = 8.854e-12 F/m and permeability u0 = 4pi x 10^-7 H/m.',
        '',
        '## Question 1 (25 Marks)',
        '(a) State Gauss law for electric fields and derive the electric field intensity E due to',
        '    an infinite uniform line charge of density rho_L along the z-axis.',
        '(b) A spherical charge distribution has rho_v = 10 r C/m^3 for 0 <= r <= 2 m and 0',
        '    elsewhere. Determine E in both regions r < 2 m and r > 2 m.',
        '',
        '## Question 2 (25 Marks)',
        '(a) Derive the wave equation for E in a linear, homogeneous, lossy dielectric medium.',
        '(b) A 100 MHz uniform plane wave propagates in seawater (sigma = 4 S/m, er = 81).',
        '    Compute the attenuation constant alpha, phase constant beta, and skin depth delta.',
        '',
        '## Question 3 (25 Marks)',
        'Explain the physical significance of displacement current density in Maxwell equations',
        'and calculate the standing wave ratio (SWR) for a 50-ohm line terminated in 75 + j25 ohm.',
      ],
    },
    {
      fileName: 'sample_eie412_mid_2025.pdf',
      courseCode: 'EIE 412',
      title: 'Digital Signal Processing Mid-Semester Assessment',
      category: 'Mid-Semester Examination Questions',
      metaLine: '400 Level | Second Semester | Duration: 90 Minutes',
      lines: [
        '## Mid-Semester Instructions',
        'Attempt ALL THREE (3) questions. Non-programmable scientific calculators are permitted.',
        '',
        '## Question 1 (15 Marks) - Discrete-Time Systems & Convolution',
        'Given impulse response h[n] = (0.5)^n u[n] and input x[n] = u[n] - u[n-4]:',
        '(a) Compute the linear convolution y[n] = x[n] * h[n] analytically.',
        '(b) Determine whether the system is BIBO stable and causal. Justify rigorously.',
        '',
        '## Question 2 (15 Marks) - Z-Transform & Frequency Response',
        'A causal LTI filter is governed by y[n] - 0.7 y[n-1] + 0.12 y[n-2] = x[n] + 0.5 x[n-1].',
        '(a) Find the transfer function H(z) and sketch the pole-zero diagram.',
        '(b) Specify the Region of Convergence (ROC).',
        '',
        '## Question 3 (10 Marks) - DFT & Radix-2 FFT',
        'Calculate the 4-point DFT of sequence x[n] = {1, 2, -1, 0} using the butterfly structure.',
      ],
    },
    {
      fileName: 'sample_eee204_guide.pdf',
      courseCode: 'EEE 204',
      title: 'Network Analysis & Laplace Transform Study Guide',
      category: 'Tutorials and Study Guides',
      metaLine: '200 Level | Second Semester',
      lines: [
        '## Worked Tutorial: Second-Order RLC Transient Analysis',
        'Consider a series RLC circuit with R = 20 ohm, L = 0.1 H, C = 100 uF driven by a',
        '12 V DC step at t = 0 with zero initial energy stored.',
        '',
        '## Step 1: S-Domain Equivalent Impedance',
        'Z(s) = R + sL + 1/(sC) = 20 + 0.1s + 10000/s.',
        'The source transforms as V(s) = 12 / s.',
        '',
        '## Step 2: Current Transform I(s)',
        'I(s) = V(s) / Z(s) = 120 / (s^2 + 200s + 100000).',
        'Damping ratio zeta = alpha / omega_0 = 100 / sqrt(100000) = 0.316 < 1 (underdamped).',
        '',
        '## Step 3: Time-Domain Response',
        'Completing the square yields s = -100 +/- j300, giving damped frequency wd = 300 rad/s.',
        'Therefore i(t) = 0.4 * exp(-100t) * sin(300t) A for t >= 0.',
      ],
    },
    {
      fileName: 'sample_eie502_notes.pdf',
      courseCode: 'EIE 502',
      title: 'Power System Load Flow & Stability Analysis',
      category: 'Lecture Notes',
      metaLine: '500 Level | First Semester',
      lines: [
        '## 1. Bus Admittance Matrix (Y_bus) Formulation',
        'For an N-bus interconnected transmission grid, nodal current injections satisfy I = Y_bus * V.',
        'Diagonal elements Y_ii equal the sum of all admittances connected to bus i, while',
        'off-diagonal elements Y_ij = -y_ij for i != j.',
        '',
        '## 2. Newton-Raphson Load Flow Equations',
        'Active and reactive power mismatches at PQ and PV buses are linearized via the',
        'Jacobian matrix J = [J1 J2; J3 J4] relating [delta_P; delta_Q] to [delta_theta; delta_V/V].',
        'Quadratic convergence is typically achieved within 3 to 5 iterations.',
        '',
        '## 3. Equal-Area Criterion for Transient Stability',
        'Following a three-phase fault and breaker clearing, the synchronous machine remains',
        'transiently stable provided accelerating area A1 <= maximum decelerating area A2.',
      ],
    },
    {
      fileName: 'sample_eee305_assignment.pdf',
      courseCode: 'EEE 305',
      title: 'Problem Set 2: MOSFET Amplifier Biasing & Small-Signal Gain',
      category: 'Assignments',
      metaLine: '300 Level | First Semester | Submission Due: Week 7',
      lines: [
        '## Assignment Objectives',
        'Design and verify a common-source NMOS amplifier operating at V_DD = 10 V with midband',
        'voltage gain |A_v| >= 12 V/V and quiescent drain current I_DQ = 1.5 mA.',
        '',
        '## Problem 1: DC Operating Point',
        'Given k_n = 2 mA/V^2 and V_tn = 1.2 V (ignore channel-length modulation lambda = 0):',
        'Determine R_D, R_S, and voltage-divider resistors R1, R2 for thermal bias stability.',
        '',
        '## Problem 2: Hybrid-Pi Small-Signal Analysis',
        'Compute transconductance g_m, input impedance R_in, and output impedance R_out.',
        'Include SPICE simulation plots verifying -3 dB lower and upper cutoff frequencies.',
      ],
    },
    {
      fileName: 'sample_eie101_notes.pdf',
      courseCode: 'EIE 101',
      title: 'Foundations of Electrical Circuits & Instrumentation',
      category: 'Lecture Notes',
      metaLine: '100 Level | First Semester',
      lines: [
        '## 1. SI Units, Charge, Current & Voltage',
        'Electric current i(t) = dq/dt (Amperes). Voltage v_ab = dw/dq (Volts). Instantaneous',
        'power absorbed by a passive element is p(t) = v(t) * i(t) under passive sign convention.',
        '',
        '## 2. Kirchhoff Laws & Nodal Analysis',
        'KCL: Algebraic sum of currents entering any node equals zero.',
        'KVL: Algebraic sum of voltages around any closed loop equals zero.',
        'Combine with Ohm law (v = iR) to solve multi-mesh resistive networks systematically.',
      ],
    },
    {
      fileName: 'sample_eie411_past_2023.pdf',
      courseCode: 'EIE 411',
      title: 'Control Systems Engineering Past Questions (2023/2024)',
      category: 'Past Examination Questions',
      metaLine: '400 Level | First Semester | Time Allowed: 3 Hours',
      lines: [
        '## Question 1: Routh-Hurwitz Stability Criterion',
        'Determine the range of positive gain K for which the unity-feedback system with open-loop',
        'transfer function G(s) = K / [s(s+2)(s+5)] remains closed-loop stable.',
        '',
        '## Question 2: Root Locus & Lead Compensator Design',
        'Sketch the root locus of G(s)H(s) = K / [s(s+4)(s+6)] showing asymptotes, centroid,',
        'breakaway points, and imaginary-axis crossings.',
        '',
        '## Question 3: State-Space Controllability & Observability',
        'Test the state model dx/dt = Ax + Bu, y = Cx for full state controllability.',
      ],
    },
  ];

  for (const s of samples) {
    const target = path.join(SAMPLES_DIR, s.fileName);
    if (!fs.existsSync(target)) {
      const pdfBuf = buildAcademicPdfBuffer(
        s.courseCode,
        s.title,
        s.category,
        s.metaLine,
        s.lines
      );
      fs.writeFileSync(target, pdfBuf);
    }
  }
}

ensureSampleDocuments();

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.length > 0) {
    return queryToken;
  }
  return null;
}

async function verifyCaller(
  req: Request
): Promise<{ decoded: DecodedIdToken; rawToken: string } | null> {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(rawToken);
    return { decoded, rawToken };
  } catch {
    return null;
  }
}

async function isAuthorizedAdmin(
  decoded: DecodedIdToken,
  rawToken: string
): Promise<boolean> {
  if (decoded.email_verified !== true) return false;
  if (decoded.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(decoded.uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${rawToken}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).replace('.', '').toLowerCase() || 'bin';
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : 'bin';
    const unique = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `mat_${unique}.${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          'Unsupported document type. Allowed formats: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, CSV, ZIP.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'eie-learn' });
  });

  app.post('/api/files/upload', async (req: Request, res: Response) => {
    const authResult = await verifyCaller(req);
    if (!authResult) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const adminAllowed = await isAuthorizedAdmin(
      authResult.decoded,
      authResult.rawToken
    );
    if (!adminAllowed) {
      res.status(403).json({ error: 'Administrator privileges required to upload documents.' });
      return;
    }

    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No document file was provided.' });
        return;
      }
      const ext =
        path.extname(req.file.originalname).replace('.', '').toLowerCase() || 'pdf';
      res.json({
        fileId: req.file.filename,
        fileName: req.file.originalname,
        fileExtension: ext,
        fileMimeType: MIME_BY_EXT[ext] || req.file.mimetype || 'application/octet-stream',
        fileSizeBytes: Math.trunc(req.file.size),
      });
    });
  });

  app.get('/api/files/:fileId', async (req: Request, res: Response) => {
    const authResult = await verifyCaller(req);
    if (!authResult) {
      res.status(401).json({ error: 'Authentication required to access course materials.' });
      return;
    }

    const fileId = req.params.fileId;
    if (!fileId || !/^[a-zA-Z0-9_\-\.]+$/.test(fileId) || fileId.includes('..')) {
      res.status(400).json({ error: 'Invalid document identifier.' });
      return;
    }

    const uploadedPath = path.resolve(UPLOADS_DIR, fileId);
    const samplePath = path.resolve(SAMPLES_DIR, fileId);
    const resolvedPath = fs.existsSync(uploadedPath)
      ? uploadedPath
      : fs.existsSync(samplePath)
      ? samplePath
      : null;

    if (!resolvedPath) {
      res.status(404).json({ error: 'Requested learning document was not found on server.' });
      return;
    }

    const ext = path.extname(fileId).replace('.', '').toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const downloadName =
      typeof req.query.name === 'string' && req.query.name.trim()
        ? req.query.name.replace(/["\r\n]/g, '')
        : fileId;
    const isDownload = req.query.download === '1';

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${downloadName}"`
    );
    fs.createReadStream(resolvedPath).pipe(res);
  });

  app.delete('/api/files/:fileId', async (req: Request, res: Response) => {
    const authResult = await verifyCaller(req);
    if (!authResult) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const adminAllowed = await isAuthorizedAdmin(
      authResult.decoded,
      authResult.rawToken
    );
    if (!adminAllowed) {
      res.status(403).json({ error: 'Administrator privileges required to remove documents.' });
      return;
    }

    const fileId = req.params.fileId;
    if (!fileId || !/^[a-zA-Z0-9_\-\.]+$/.test(fileId) || fileId.includes('..')) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const uploadedPath = path.resolve(UPLOADS_DIR, fileId);
    if (uploadedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(uploadedPath)) {
      fs.unlinkSync(uploadedPath);
    }
    res.json({ deleted: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`EIE LEARN server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EIE LEARN server:', err);
  process.exit(1);
});
