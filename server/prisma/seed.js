require('dotenv').config();
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/utils/password');

async function main() {
  if (process.env.SEED_SUPER_ADMIN_EMAIL && process.env.SEED_SUPER_ADMIN_PASSWORD) {
    const passwordHash = await hashPassword(process.env.SEED_SUPER_ADMIN_PASSWORD);
    await prisma.user.upsert({
      where: { email: process.env.SEED_SUPER_ADMIN_EMAIL.toLowerCase() },
      update: {},
      create: {
        fullName: process.env.SEED_SUPER_ADMIN_NAME || 'Super Administrator',
        email: process.env.SEED_SUPER_ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });
    console.log('Super administrator seed is complete.');
  } else {
    console.log('Super administrator seed skipped: configure SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD.');
  }

  if (process.env.SEED_COLLEGE_ADMIN_EMAIL && process.env.SEED_COLLEGE_ADMIN_PASSWORD && process.env.SEED_COLLEGE_ID) {
    const college = await prisma.college.findUnique({ where: { id: process.env.SEED_COLLEGE_ID } });
    if (!college) throw new Error('SEED_COLLEGE_ID does not reference an existing college.');
    const passwordHash = await hashPassword(process.env.SEED_COLLEGE_ADMIN_PASSWORD);
    await prisma.user.upsert({
      where: { email: process.env.SEED_COLLEGE_ADMIN_EMAIL.toLowerCase() },
      update: { managedCollegeId: college.id, role: 'COLLEGE_ADMIN', isActive: true },
      create: {
        fullName: process.env.SEED_COLLEGE_ADMIN_NAME || 'College Administrator',
        email: process.env.SEED_COLLEGE_ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        role: 'COLLEGE_ADMIN',
        managedCollegeId: college.id,
        isActive: true,
      },
    });
    console.log('College administrator seed is complete.');
  } else {
    console.log('College administrator seed skipped: configure the college administrator email, password, and college ID.');
  }

  const sppu = await prisma.university.upsert({
    where: { code: 'SPPU' },
    update: { name: 'Savitribai Phule Pune University', isActive: true },
    create: { name: 'Savitribai Phule Pune University', code: 'SPPU', isActive: true },
  });
  await prisma.college.upsert({
    where: { code: 'RHSAPAT' },
    update: {
      name: 'R. H. Sapat College of Engineering, Management Studies and Research',
      universityId: sppu.id,
      city: 'Nashik',
      state: 'Maharashtra',
      country: 'India',
      isActive: true,
    },
    create: {
      name: 'R. H. Sapat College of Engineering, Management Studies and Research',
      code: 'RHSAPAT',
      universityId: sppu.id,
      city: 'Nashik',
      state: 'Maharashtra',
      country: 'India',
      isActive: true,
    },
  });
  const pattern = await prisma.academicPattern.upsert({
    where: { universityId_patternCode: { universityId: sppu.id, patternCode: 'SPPU-2024' } },
    update: { name: 'SPPU 2024 Pattern', isActive: true },
    create: { name: 'SPPU 2024 Pattern', patternCode: 'SPPU-2024', universityId: sppu.id, isActive: true },
  });
  for (let semesterNumber = 1; semesterNumber <= 6; semesterNumber++) {
    await prisma.semester.upsert({
      where: { academicPatternId_semesterNumber: { academicPatternId: pattern.id, semesterNumber } },
      update: { name: `Semester ${semesterNumber}` },
      create: { name: `Semester ${semesterNumber}`, semesterNumber, academicPatternId: pattern.id },
    });
  }

  const firstYearSubjects = [
    ['BSC-101-BES','Engineering Mathematics-I'], ['BSC-102-BES','Engineering Physics'],
    ['BSC-103-BES','Engineering Chemistry'], ['ESC-101-ETC','Basic Electronics Engineering'],
    ['ESC-102-ELE','Basic Electrical Engineering'], ['ESC-103-MEC','Engineering Graphics'],
    ['ESC-104-CVL','Engineering Mechanics'], ['ESC-105-COM','Fundamentals of Programming Languages'],
    ['VSE-101','Manufacturing Practice Workshop'], ['VSE-102','Design Thinking'],
    ['AEC-101','Professional Communication Skills'], ['CCC-101','Co-Curricular Course-I'],
    ['BSC-151-BES','Engineering Mathematics-II'], ['PCC-151-ITT','Programming and Problem Solving'],
    ['IKS-151','Indian Knowledge System'], ['CCC-151','Co-Curricular Course-II'],
  ];
  for (const [code, title] of firstYearSubjects) {
    await prisma.subject.upsert({
      where: { code },
      update: { title, isActive: true },
      create: { code, title, isActive: true, status: 'UNDER_REVIEW' },
    });
  }

  const mechanical = await prisma.branch.upsert({
    where: { code: 'MEC' },
    update: { name: 'Mechanical Engineering' },
    create: { name: 'Mechanical Engineering', code: 'MEC' },
  }).catch(() => prisma.branch.findUnique({where: {code: 'MEC'}}));

  const mechanicalSubjects = {
    3: [
      ['PCC-201-MEC','Solid Mechanics'], ['PCC-202-MEC','Engineering Thermodynamics'],
      ['PCC-203-MEC','Engineering Materials & Metallurgy'], ['PCC-204-MEC','Material Testing and Characterization Lab'],
      ['MDM-221-MEC','Engineering Mathematics-III'], ['MDM-222-MEC','Electrical/Electronics and Computer Interfacing Technology Lab'],
      ['VSE-231-MEC','Workshop Practices'], ['HSSM-232-MEC','Entrepreneurship Development and Innovation'],
      ['VEC-233-MEC','Universal Human Values'], ['CEP-241-MEC','Community Engagement Project'],
    ],
    4: [
      ['PCC-251-MEC','Fluid Mechanics'], ['PCC-252-MEC','Manufacturing Processes-I'],
      ['PCC-253-MEC','Applied Thermodynamics'], ['PCC-254-MEC','Thermo-Fluid Engineering Lab I'],
      ['MDM-271-MEC','Artificial Intelligence and Machine Learning'], ['VSE-281-MEC','Solid Modeling and Drafting'],
      ['VSE-282-MEC','Data Science & AIML'], ['AEC-283-MEC','Modern Indian Language: 02'],
      ['HSSM-284-MEC','Engineering Economics and Financial Management'], ['VEC-285-MEC','Environmental Science and Sustainable Development'],
      [null,'Task Force for Curriculum Design and Development'],
    ],
    5: [
      ['PCC-301-MEC','Heat & Mass Transfer'], ['PCC-302-MEC','Theory of Machines'],
      ['PCC-303-MEC','Design of Machine Elements'], ['PCC-304-MEC','Manufacturing Process-II'],
      ['PCC-305-MEC','Metrology and Quality Control'], ['PCC-306-MEC','Industrial Fluid Power Lab'],
      ['MDM-331-MEC','Industrial Robotics'], ['MDM-332-MEC','Smart Mechatronics Systems'],
      [null,'Open Elective'],
    ],
    6: [
      ['PCC-351-MEC','Computer Integrated Manufacturing'], ['PCC-352-MEC','Refrigeration & Air-conditioning'],
      ['PCC-353-MEC','Transmission System Design'], ['PCC-354-MEC','Thermal and Fluid Engineering Lab-II'],
      ['MDM-371','Digital Manufacturing Laboratory'], ['MDM 372-MEC','Engineering Simulation and Analysis'],
      ['VSE 381','Solar Technology and Maintenance'], ['PEC 361-MEC','Program Elective-I'],
      ['PEC 362-MEC','Program Elective-II'],
    ],
  };
  for (const [semesterNumber, subjects] of Object.entries(mechanicalSubjects)) {
    const semester = await prisma.semester.findUnique({where: {academicPatternId_semesterNumber: {academicPatternId: pattern.id, semesterNumber: Number(semesterNumber)}}});
    for (const [code, title] of subjects) {
      let subject;
      if (code) subject = await prisma.subject.upsert({where: {code}, update: {title, isActive: true, status: 'PUBLISHED'}, create: {code, title, isActive: true, status: 'PUBLISHED'}});
      else {
        const existing = await prisma.subject.findFirst({where: {code: null, title}});
        subject = existing
          ? await prisma.subject.update({where: {id: existing.id}, data: {isActive: true, status: 'UNDER_REVIEW'}})
          : await prisma.subject.create({data: {title, isActive: true, status: 'UNDER_REVIEW'}});
      }
      await prisma.subjectOffering.upsert({
        where: {subjectId_branchId_semesterId_divisionGroup: {subjectId: subject.id, branchId: mechanical.id, semesterId: semester.id, divisionGroup: 'ALL'}},
        update: {isActive: true, status: 'PUBLISHED', publishedAt: new Date()},
        create: {subjectId: subject.id, branchId: mechanical.id, semesterId: semester.id, divisionGroup: 'ALL', isActive: true, status: 'PUBLISHED', publishedAt: new Date()},
      });
    }
  }
  console.log('Verified SPPU academic subject seed is complete; no unit titles or unverified unit counts were added.');
}

main().finally(() => prisma.$disconnect()).catch(error => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});
