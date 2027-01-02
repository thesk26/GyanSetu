export const getSemesterNumber = semester => {
  if (!semester) return null;
  const match = String(semester).match(/\d+/);
  return match ? Number(match[0]) : null;
};

export const getMySubjects = async (semesterId = '') => {
  const {apiRequest} = await import('./api/client');
  const query = semesterId ? `?semesterId=${encodeURIComponent(semesterId)}` : '';
  const rows = await apiRequest(`/api/my-subjects${query}`);
  return Array.isArray(rows) ? rows : [];
};

export const getSubjectUnits = async subjectOfferingId => {
  const subjects = await getMySubjects();
  const offering = subjects.find(item => item.id === subjectOfferingId);
  return Array.isArray(offering?.units) ? offering.units : [];
};
