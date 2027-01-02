import React, {useEffect, useState} from 'react';
import {Navigate, Route, Routes, useNavigate} from 'react-router-dom';
import {api, getSession, saveSession} from './api';
import {adminPasswordReset, adminFirebaseSignOut, getBrowserMessaging} from './firebase';

const modules = [
  ['dashboard', 'Dashboard'],
  ['universities', 'Universities'],
  ['colleges', 'Colleges'],
  ['branches', 'Branches'],
  ['college-branches', 'College branches'],
  ['academic-patterns', 'Academic patterns'],
  ['college-academics', 'College academic years'],
  ['semesters', 'Semesters'],
  ['divisions', 'Divisions'],
  ['subjects', 'Subjects'],
  ['subject-offerings', 'Subject offerings'],
  ['units', 'Units'],
  ['subject-alternatives', 'Subject alternative groups'],
  ['subject-alternative-members', 'Alternative subjects'],
  ['academic-imports', 'Academic imports'],
  ['college-subject-overrides', 'Syllabus overrides'],
  ['college-unit-overrides', 'Unit overrides'],
  ['enrollments', 'Student enrollments'],
  ['materials', 'Study materials'],
  ['announcements', 'Announcements'],
  ['events', 'Events'],
  ['notifications', 'Notifications'],
  ['payments', 'Payments & packages'],
  ['timetable', 'Timetable'],
  ['audit-logs', 'Audit logs'],
  ['users', 'Students & admins'],
];

function Login({onLogin}) {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async event => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (!identifier.trim()) throw new Error('Enter the administrator email or mobile number.');
      if (!password) throw new Error('Enter your password.');
      const data = await api.adminLogin(identifier.trim(), password);
      if (!['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(data.user.role)) throw new Error('Administrator access is required.');
      const nextSession = {...data.tokens, user: data.user};
      saveSession(nextSession);
      onLogin(nextSession);
      getBrowserMessaging().then(async browser => {
        if (browser?.token) await api.registerDeviceToken(browser.token, 'WEB');
      }).catch(() => {});
      navigate('/');
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="brand-mark">G</div>
        <p className="eyebrow">GYANSETU</p>
        <h1>Administrator login</h1>
        <p className="muted">Manage academic content and college operations.</p>
        <form onSubmit={submit}>
          <label>Email or mobile<input value={identifier} onChange={e => setIdentifier(e.target.value)} autoComplete="username" /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></label>
          {error ? <div className="alert error">{error}</div> : null}
          <button type="button" className="text-button" disabled={loading || !identifier.includes('@')} onClick={async () => { setError(''); try { await adminPasswordReset(identifier.trim()); setError('Password reset email sent.'); } catch (e) { setError(e.message); } }}>Forgot password</button>
          <button className="primary" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
        </form>
      </section>
    </main>
  );
}

function Layout({session, onLogout, children}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <div className="app-shell">
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand"><div className="brand-mark small">G</div><strong>GyanSetu</strong></div>
        <nav>
          {modules.map(([path, label]) => (
            <button key={path} onClick={() => {navigate(path === 'dashboard' ? '/' : `/${path}`); setOpen(false);}}>{label}</button>
          ))}
        </nav>
        <button className="logout" onClick={onLogout}>Logout</button>
      </aside>
      <section className="main">
        <header className="topbar">
          <button className="menu" onClick={() => setOpen(v => !v)}>☰</button>
          <div><strong>{session.user.fullName}</strong><span>{session.user.role.replace('_', ' ')}</span></div>
        </header>
        <main className="content">{children}</main>
      </section>
    </div>
  );
}

function Dashboard({session}) {
  const [stats, setStats] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [breakdowns, setBreakdowns] = useState({branch: [], semester: [], division: []});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.academicStats().then(data => {
      setRecentActivity(data.recentActivity || []);
      setBreakdowns({
        branch: data.studentsByBranch || [],
        semester: data.studentsBySemester || [],
        division: data.studentsByDivision || [],
      });
      setStats([
        ['Universities', data.universities], ['Colleges', data.colleges], ['Active colleges', data.activeColleges],
        ['Registered students', data.registeredStudents], ['Active students', data.activeStudents],
        ['Enrolled students', data.studentsWithEnrollment], ['Without enrollment', data.studentsWithoutEnrollment],
        ['Incomplete profiles', data.incompleteProfiles],
        ['Academic patterns', data.academicPatterns], ['Branches', data.branches], ['Semesters', data.semesters],
        ['Subjects', data.subjects], ['Published subjects', data.publishedSubjects], ['Draft subjects', data.draftSubjects],
        ['Units', data.units], ['Uploaded materials', data.uploadedMaterials], ['Pending reviews', data.pendingContentReviews],
        ['Published announcements', data.publishedAnnouncements], ['Upcoming events', data.upcomingEvents], ['Notifications', data.notifications],
      ].map(([label, value]) => ({label, value})));
    }).catch(() => {
      setStats([]);
      setRecentActivity([]);
      setBreakdowns({branch: [], semester: [], division: []});
    }).finally(() => setLoading(false));
  }, [session]);
  const renderBreakdown = (title, items) => (
    <section className="panel" key={title}>
      <h2>{title}</h2>
      {items.length ? (
        <div className="table-wrap"><table><thead><tr><th>Group</th><th>Students</th></tr></thead><tbody>
          {items.map(item => <tr key={item.label}><td><strong>{item.label}</strong></td><td>{item.count}</td></tr>)}
        </tbody></table></div>
      ) : <p className="muted">No enrollment records yet.</p>}
    </section>
  );
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Dashboard</h1></div></div>
      {loading ? <div className="alert">Loading real dashboard data...</div> : (
        <div className="stat-grid">{stats.map(stat => <article className="stat-card" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></article>)}</div>
      )}
      <section className="panel"><h2>Welcome, {session.user.fullName}</h2><p className="muted">Use the navigation to manage GyanSetu academic and college operations.</p></section>
      <div className="stat-grid">
        {renderBreakdown('Students by branch', breakdowns.branch)}
        {renderBreakdown('Students by semester', breakdowns.semester)}
        {renderBreakdown('Students by division', breakdowns.division)}
      </div>
      <section className="panel"><h2>Recent administrative activity</h2>
        {recentActivity.length ? <div className="table-wrap"><table><thead><tr><th>Activity</th><th>Actor</th><th>Time</th></tr></thead><tbody>{recentActivity.map(row => <tr key={row.id}><td><strong>{row.action}</strong><span>{row.entityType}</span></td><td>{row.actor?.fullName || 'System'}</td><td>{new Date(row.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="muted">No administrative activity recorded.</p>}
      </section>
    </div>
  );
}

const schemas = {
  universities: {title:'Universities', fields:[['name','Name','text'],['code','Code','text'],['isActive','Active','boolean']]},
  colleges: {title:'Colleges', fields:[['name','Name','text'],['code','Code','text'],['universityId','University (optional)','ref:universities'],['email','Email','email'],['city','City','text'],['state','State','text'],['isActive','Active','boolean']]},
  branches: {title:'Branches', fields:[['name','Name','text'],['code','Code','text']]},
  'academic-patterns': {title:'Academic patterns', fields:[['name','Name','text'],['patternCode','Pattern code','text'],['universityId','University (optional)','ref:universities'],['isActive','Active','boolean']]},
  semesters: {title:'Semesters', fields:[['semesterNumber','Semester number','number'],['name','Name','text'],['academicPatternId','Academic pattern','ref:academic-patterns']]},
  'college-branches': {title:'College branches', fields:[['collegeId','College','ref:colleges'],['branchId','Engineering branch','ref:branches'],['isActive','Active','boolean']]},
  'college-academics': {title:'College academic years', fields:[['collegeId','College','ref:colleges'],['academicPatternId','Academic pattern','ref:academic-patterns'],['academicYear','Academic year','text'],['isActive','Active','boolean']]},
  divisions: {title:'Divisions', fields:[['collegeBranchId','College branch','ref:college-branches'],['academicYear','Academic year','text'],['name','Division name','text']]},
  'subject-offerings': {title:'Subject offerings', fields:[['subjectId','Subject','ref:subjects'],['branchId','Branch','ref:branches'],['semesterId','Semester','ref:semesters'],['divisionGroup','Division group (ALL if shared)','text'],['alternativeGroup','Alternative group (optional)','text'],['status','Publication status','select:DRAFT,UNDER_REVIEW,PUBLISHED,ARCHIVED'],['isActive','Active','boolean']]},
  'subject-alternatives': {title:'Subject alternative groups', fields:[['code','Code','text'],['name','Name','text'],['isActive','Active','boolean']]},
  'subject-alternative-members': {title:'Alternative subjects', fields:[['groupId','Alternative group','ref:subject-alternatives'],['subjectOfferingId','Subject offering','ref:subject-offerings'],['isRequired','Required member','boolean']]},
  enrollments: {title:'Student enrollments', fields:[['studentProfileId','Student account','ref:users'],['collegeBranchId','College branch','ref:college-branches'],['semesterId','Semester','ref:semesters'],['academicYear','Academic year','text'],['divisionId','Division (optional)','ref:divisions']]},
  subjects: {title:'Subjects', fields:[['title','Title','text'],['code','Code','text'],['description','Description','textarea'],['status','Status','select:DRAFT,UNDER_REVIEW,PUBLISHED,ARCHIVED'],['isActive','Active','boolean']]},
  units: {title:'Units', fields:[['unitNumber','Unit number','number'],['title','Title','text'],['description','Description','textarea'],['subjectOfferingId','Subject offering','ref:subject-offerings']]},
  'college-subject-overrides': {title:'College syllabus overrides', fields:[['collegeId','College','ref:colleges'],['status','Status','select:ADDED,HIDDEN,REPLACED,MODIFIED,EXCLUDED'],['sharedOfferingId','Shared offering','ref:subject-offerings'],['replacementOfferingId','Replacement offering (optional)','ref:subject-offerings'],['divisionGroup','Division/group','text'],['reason','Reason','textarea']]},
  'college-unit-overrides': {title:'College unit overrides', fields:[['collegeId','College','ref:colleges'],['unitId','Unit','ref:units'],['status','Status','select:ADDED,HIDDEN,REPLACED,MODIFIED,EXCLUDED'],['title','Replacement title','text'],['description','Replacement description','textarea']]},
  announcements: {title:'Announcements', fields:[['title','Title','text'],['description','Description','textarea'],['collegeId','College (optional for platform-wide)','ref:colleges'],['status','Status','select:DRAFT,PUBLISHED,ARCHIVED'],['expiresAt','Expiry date','datetime']]},
  events: {title:'Academic events', fields:[['title','Title','text'],['description','Description','textarea'],['collegeId','College (optional for platform-wide)','ref:colleges'],['eventType','Event type','select:EXAM,WORKSHOP,SEMINAR,WEBINAR,HOLIDAY,OTHER'],['startDate','Start date','datetime'],['endDate','End date','datetime'],['venue','Venue','text'],['isPublished','Published','boolean']]},
};

function ResourceScreen({resource}) {
  const schema = schemas[resource] || {title:resource, fields:[]};
  const protectedAcademicResources = ['college-branches', 'college-academics', 'divisions', 'enrollments'];
  const canEditAcademicRecord = resource !== 'enrollments';
  const canDeleteAcademicRecord = !protectedAcademicResources.includes(resource);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({});
  const [search, setSearch] = useState('');
  const [references, setReferences] = useState({});

  useEffect(() => {
    let active = true;
    const refFields = schema.fields.filter(([, , type]) => type?.startsWith('ref:'));
    Promise.all(refFields.map(async ([key, , type]) => {
      const resourceName = type.slice(4);
      const response = await api.list(resourceName, {limit:100});
      return [key, response.rows || response || []];
    })).then(entries => {
      if (active) setReferences(Object.fromEntries(entries));
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [resource]);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const data = await api.list(resource, search ? {search, limit:100} : {limit:100});
      setRows(data.rows || data || []);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [resource, search]);

  const openCreate = () => {
    setEditId(null);
    setForm(Object.fromEntries(schema.fields.map(([key, , type]) => [
      key,
      type === 'boolean'
        ? key === 'isActive'
        : type?.startsWith('select:') && type.split(':')[1].startsWith('DRAFT,')
          ? 'DRAFT'
          : '',
    ])));
    setShowForm(true);
  };
  const openEdit = row => { setEditId(row.id); setForm({...row}); setShowForm(true); };
  const submit = async event => {
    event.preventEvent?.();
    event.preventDefault();
    const body = Object.fromEntries(schema.fields.map(([key]) => [key, form[key]]));
    schema.fields.forEach(([key, , type]) => {
      if (type === 'boolean') body[key] = body[key] === true;
      if (type === 'number') body[key] = body[key] === '' ? null : Number(body[key]);
      if (body[key] === '') body[key] = null;
    });
    try { editId ? await api.update(resource, editId, body) : await api.create(resource, body); setShowForm(false); load(); }
    catch (e) { setError(e.message); }
  };
  const remove = async row => {
    if (!window.confirm(`Delete ${row.name || row.title || row.code || 'this record'}?`)) return;
    try { await api.remove(resource, row.id); load(); } catch (e) { setError(e.message); }
  };

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">MANAGEMENT</p><h1>{schema.title}</h1></div>{schema.fields.length ? <button className="primary" onClick={openCreate}>+ Add new</button>:null}</div>
      {error ? <div className="alert error">{error}</div>:null}
      <div className="toolbar"><input placeholder={`Search ${schema.title.toLowerCase()}`} value={search} onChange={e => setSearch(e.target.value)} /></div>
      {loading ? <div className="alert">Loading...</div> : (
        <div className="table-wrap"><table><thead><tr><th>Name / title</th><th>Code / status</th><th>Actions</th></tr></thead><tbody>
          {rows.map(row => <tr key={row.id}><td><strong>{row.name || row.title || row.fullName || row.branch?.name || row.academicPattern?.name || row.subject?.title || row.id}</strong><span>{row.description || row.email || row.college?.name || row.collegeId || row.id}</span></td><td>{row.code || row.status || row.eventType || row.role || (row.isActive === false ? 'Inactive' : row.isActive ? 'Active' : '—')}</td><td>{canEditAcademicRecord?<button onClick={() => openEdit(row)}>Edit</button>:null}{schema.fields.length && canDeleteAcademicRecord?<button className="danger" onClick={() => remove(row)}>Delete</button>:null}</td></tr>)}
          {!rows.length?<tr><td colSpan="3" className="empty">No records available.</td></tr>:null}
        </tbody></table></div>
      )}
      {showForm ? <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowForm(false)}><form className="modal" onSubmit={submit}><h2>{editId?'Edit':'Create'} {schema.title.slice(0,-1)}</h2>
        {schema.fields.map(([key,label,type]) => {
          if (type === 'boolean') return <label className="check" key={key}><input type="checkbox" checked={form[key] === undefined ? key === 'isActive' : Boolean(form[key])} onChange={e => setForm({...form,[key]:e.target.checked})}/>{label}</label>;
          if (type?.startsWith('select:')) return <label key={key}>{label}<select value={form[key] || ''} onChange={e => setForm({...form,[key]:e.target.value})}><option value="">Select...</option>{type.split(':')[1].split(',').map(v => <option key={v}>{v}</option>)}</select></label>;
          if (type?.startsWith('ref:')) return <label key={key}>{label}<select required={!label.toLowerCase().includes('optional')} value={form[key] || ''} onChange={e => setForm({...form,[key]:e.target.value})}><option value="">Select...</option>{(references[key] || []).map(row => {
            const value = type === 'ref:users' ? row.studentProfile?.id : row.id;
            const labelValue = row.fullName || row.name || row.title || row.branch?.name || row.academicPattern?.name || row.subject?.title || row.collegeBranch?.branch?.name || row.college?.name || row.id;
            return value ? <option key={value} value={value}>{labelValue}</option> : null;
          })}</select></label>;
          if (type === 'textarea') return <label key={key}>{label}<textarea value={form[key] || ''} onChange={e => setForm({...form,[key]:e.target.value})}/></label>;
          return <label key={key}>{label}<input type={type === 'datetime'?'datetime-local':type} value={form[key] ?? ''} onChange={e => setForm({...form,[key]:e.target.value})}/></label>;
        })}
        <div className="modal-actions"><button type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary" type="submit">Save</button></div>
      </form></div>:null}
    </div>
  );
}

function Materials() {
  const [rows, setRows] = useState([]);
  const [offerings, setOfferings] = useState([]);
  const [units, setUnits] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({title:'', description:'', category:'PDF', status:'DRAFT', collegeId:'', subjectOfferingId:'', unitId:'', isPremium:false});
  const [files, setFiles] = useState([]);
  const load = async () => {
    setLoading(true);
    try {
      const [d, o, u, c] = await Promise.all([
        api.list('materials', {limit:100}),
        api.list('subject-offerings', {limit:100}).catch(() => ({rows:[]})),
        api.list('units', {limit:100}).catch(() => ({rows:[]})),
        api.list('colleges', {limit:100}).catch(() => ({rows:[]})),
      ]);
      setRows(d.rows || d || []);
      setOfferings(o.rows || o || []);
      setUnits(u.rows || u || []);
      setColleges(c.rows || c || []);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const filteredUnits = units.filter(u => !form.subjectOfferingId || u.subjectOfferingId === form.subjectOfferingId);
  const submit = async e => {
    e.preventDefault();
    setError('');
    try {
      const body = {...form, collegeId: form.collegeId || null, unitId: form.unitId || null};
      const created = await api.create('materials', body);
      if (files.length) await api.uploadMaterialFiles(created.id, files);
      setForm({title:'', description:'', category:'PDF', status:'DRAFT', collegeId:'', subjectOfferingId:'', unitId:'', isPremium:false});
      setFiles([]);
      load();
    } catch (e) { setError(e.message); }
  };
  const publish = async row => {
    try { await api.update('materials', row.id, {status: row.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'}); load(); }
    catch (e) { setError(e.message); }
  };
  return <div><div className="page-heading"><div><p className="eyebrow">CONTENT</p><h1>Study materials</h1></div></div>{error ? <div className="alert error">{error}</div> : null}
    <section className="panel"><h2>Upload material</h2><form className="form-grid" onSubmit={submit}>
      <label>Title<input required value={form.title} onChange={e => setForm({...form, title:e.target.value})}/></label>
      <label>Category<select value={form.category} onChange={e => setForm({...form, category:e.target.value})}><option>NOTES</option><option>PDF</option><option>PYQ</option><option>PRACTICAL</option><option>REFERENCE</option></select></label>
      <label>Subject offering<select required value={form.subjectOfferingId} onChange={e => setForm({...form, subjectOfferingId:e.target.value, unitId:''})}><option value="">Select subject offering...</option>{offerings.map(o => <option key={o.id} value={o.id}>{o.subject?.code ? `${o.subject.code} · ` : ''}{o.subject?.title || o.id} ({o.branch?.code || ''} S{o.semester?.semesterNumber || ''})</option>)}</select></label>
      <label>Unit (optional)<select value={form.unitId} onChange={e => setForm({...form, unitId:e.target.value})}><option value="">Subject level (all units)</option>{filteredUnits.map(u => <option key={u.id} value={u.id}>Unit {u.unitNumber}{u.title ? ` · ${u.title}` : ''}</option>)}</select></label>
      <label>College (optional for shared)<select value={form.collegeId} onChange={e => setForm({...form, collegeId:e.target.value})}><option value="">Shared (all eligible colleges)</option>{colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Status<select value={form.status} onChange={e => setForm({...form, status:e.target.value})}><option>DRAFT</option><option>PUBLISHED</option><option>ARCHIVED</option></select></label>
      <label className="check"><input type="checkbox" checked={form.isPremium} onChange={e => setForm({...form, isPremium:e.target.checked})}/>Premium material (requires purchase)</label>
      <label className="wide">Description<textarea value={form.description} onChange={e => setForm({...form, description:e.target.value})}/></label>
      <label className="wide">Files<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" onChange={e => setFiles(e.target.files)}/></label>
      <button className="primary">Upload</button>
    </form></section>
    {loading ? <div className="alert">Loading...</div> : <div className="table-wrap"><table><thead><tr><th>Title</th><th>Scope / category</th><th>Access</th><th>Files</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong>{row.title}</strong><span>{row.subjectOffering?.subject?.title || row.description || ''}</span></td><td>{row.collegeId ? 'College' : 'Shared'} · {row.category}</td><td>{row.isPremium ? 'Premium' : 'Free'}</td><td>{(row.files || []).length}</td><td>{row.status}</td><td><button onClick={() => publish(row)}>{row.status === 'PUBLISHED' ? 'Set draft' : 'Publish'}</button></td></tr>)}{!rows.length ? <tr><td colSpan="6" className="empty">No study materials available.</td></tr> : null}</tbody></table></div>}
  </div>;
}

function AcademicImports() {
  const [type,setType]=useState('subjects');
  const [csv,setCsv]=useState('');
  const [preview,setPreview]=useState(null);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);

  const templates = {
    subjects: 'code,title,description,status,branchCode,patternCode,semesterNumber,divisionGroup,alternativeGroup\n',
    units: 'subjectCode,unitNumber,title,description\n',
  };
  const downloadTemplate = () => {
    const blob = new Blob([templates[type]], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href=url; anchor.download=`${type}-import-template.csv`; anchor.click();
    URL.revokeObjectURL(url);
  };
  const upload = event => {
    const file=event.target.files?.[0];
    if (!file) return;
    const reader=new FileReader();
    reader.onload=()=>setCsv(String(reader.result||''));
    reader.readAsText(file);
  };
  const previewImport=async e=>{
    e.preventDefault(); setError(''); setPreview(null);
    try { setPreview(await api.academicImport(type,'preview',csv)); }
    catch (e) { setError(e.message); }
  };
  const commitImport=async()=>{
    if (!preview?.canCommit) return;
    setSaving(true); setError('');
    try { const result=await api.academicImport(type,'commit',preview.rows); setPreview({...preview,committed:result}); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  return <div>
    <div className="page-heading"><div><p className="eyebrow">DATA IMPORT</p><h1>Academic imports</h1></div><button className="primary" onClick={downloadTemplate}>Download CSV template</button></div>
    {error?<div className="alert error">{error}</div>:null}
    <section className="panel"><h2>Preview CSV import</h2>
      <form className="form-grid" onSubmit={previewImport}>
        <label>Import type<select value={type} onChange={e=>{setType(e.target.value);setPreview(null);}}><option value="subjects">Subjects</option><option value="units">Units</option></select></label>
        <label>CSV file<input type="file" accept=".csv,text/csv" onChange={upload}/></label>
        <label className="wide">CSV content<textarea rows="8" required value={csv} onChange={e=>setCsv(e.target.value)}/></label>
        <button className="primary" type="submit">Preview without saving</button>
      </form>
    </section>
    {preview?<section className="panel"><h2>Import preview</h2><p className="muted">{preview.summary.valid} valid · {preview.summary.invalid} invalid · {preview.summary.total} total</p>
      {preview.committed?<div className="alert">Committed: {preview.committed.created} created, {preview.committed.matched} matched.</div>:null}
      <div className="table-wrap"><table><thead><tr><th>Row</th><th>Action</th><th>Validation</th></tr></thead><tbody>{preview.rows.map(row=><tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.action}</td><td>{row.errors.length?row.errors.join('; '):'Verified'}</td></tr>)}</tbody></table></div>
      {!preview.committed?<button className="primary" disabled={!preview.canCommit||saving} onClick={commitImport}>{saving?'Committing...':'Commit validated rows'}</button>:null}
    </section>:null}
  </div>;
}

function Notifications() {
  const [rows, setRows] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({title:'', message:'', type:'GENERAL', audience:'selected', collegeId:'', userIds:''});
  const load = async () => {
    try {
      const [d, c] = await Promise.all([
        api.sentNotifications({limit:100}),
        api.list('colleges', {limit:100}).catch(() => ({rows:[]})),
      ]);
      setRows(d.rows || d || []);
      setColleges(c.rows || c || []);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const submit = async e => {
    e.preventDefault();
    setError('');
    try {
      await api.create('notifications', {...form, userIds: form.userIds.split(',').map(v => v.trim()).filter(Boolean)});
      setForm({title:'', message:'', type:'GENERAL', audience:'selected', collegeId:'', userIds:''});
      load();
    } catch (e) { setError(e.message); }
  };
  return <div><div className="page-heading"><div><p className="eyebrow">COMMUNICATION</p><h1>Notifications</h1></div></div>{error ? <div className="alert error">{error}</div> : null}
    <section className="panel"><h2>Send database notification</h2><form className="form-grid" onSubmit={submit}>
      <label>Title<input required value={form.title} onChange={e => setForm({...form, title:e.target.value})}/></label>
      <label>Type<select value={form.type} onChange={e => setForm({...form, type:e.target.value})}><option>GENERAL</option><option>ANNOUNCEMENT</option><option>ACADEMIC_EVENT</option><option>MATERIAL</option><option>SYSTEM</option></select></label>
      <label>Audience<select value={form.audience} onChange={e => setForm({...form, audience:e.target.value})}><option value="selected">Selected users</option><option value="college">College</option><option value="all">All permitted users</option></select></label>
      {form.audience === 'college' ? <label>College<select required value={form.collegeId} onChange={e => setForm({...form, collegeId:e.target.value})}><option value="">Select college...</option>{colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label> : null}
      {form.audience === 'selected' ? <label className="wide">Recipient user IDs (comma separated)<input value={form.userIds} onChange={e => setForm({...form, userIds:e.target.value})}/></label> : null}
      <label className="wide">Message<textarea required value={form.message} onChange={e => setForm({...form, message:e.target.value})}/></label>
      <button className="primary">Send</button>
    </form></section>
    <div className="table-wrap"><table><thead><tr><th>Title</th><th>Type</th><th>Recipients</th><th>Sent</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong>{row.title}</strong><span>{row.message || ''}</span></td><td>{row.type || '—'}</td><td>{row.recipients?.length ?? 0}</td><td>{new Date(row.createdAt).toLocaleString()}</td></tr>)}{!rows.length ? <tr><td colSpan="4" className="empty">No notifications available.</td></tr> : null}</tbody></table></div>
  </div>;
}

function Payments() {
  const [rows, setRows] = useState([]);
  const [packages, setPackages] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [offerings, setOfferings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [pkgForm, setPkgForm] = useState({name:'', description:'', collegeId:'', subjectOfferingId:'', amountRupees:'', durationDays:'365', isActive:true});
  const load = async () => {
    setError('');
    try {
      const [payData, pkgData, refData, cData, oData] = await Promise.all([
        api.payments({search, status, limit:100}),
        api.paymentPackages(),
        api.paymentRefunds({limit:100}),
        api.list('colleges', {limit:100}).catch(() => ({rows:[]})),
        api.list('subject-offerings', {limit:100}).catch(() => ({rows:[]})),
      ]);
      setRows(payData.rows || []);
      setPackages(Array.isArray(pkgData) ? pkgData : []);
      setRefunds(refData.rows || []);
      setColleges(cData.rows || []);
      setOfferings(oData.rows || []);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const createPackage = async e => {
    e.preventDefault();
    setError('');
    try {
      const amountPaise = Math.round(Number(pkgForm.amountRupees) * 100);
      if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('Enter a valid price in INR.');
      await api.createPaymentPackage({
        name: pkgForm.name.trim(),
        description: pkgForm.description.trim() || null,
        collegeId: pkgForm.collegeId || null,
        subjectOfferingId: pkgForm.subjectOfferingId || null,
        amountPaise,
        durationDays: Number(pkgForm.durationDays) || 365,
        isActive: pkgForm.isActive,
      });
      setPkgForm({name:'', description:'', collegeId:'', subjectOfferingId:'', amountRupees:'', durationDays:'365', isActive:true});
      load();
    } catch (e) { setError(e.message); }
  };
  const togglePackage = async pkg => {
    try { await api.updatePaymentPackage(pkg.id, {isActive: !pkg.isActive}); load(); }
    catch (e) { setError(e.message); }
  };
  const requestRefund = async row => {
    const reason = window.prompt('Enter refund reason (optional):', '');
    if (reason === null) return;
    try { await api.requestRefund({paymentId: row.id, reason}); load(); }
    catch (e) { setError(e.message); }
  };
  return <div>
    <div className="page-heading"><div><p className="eyebrow">FINANCIALS</p><h1>Payments &amp; packages</h1></div></div>
    {error ? <div className="alert error">{error}</div> : null}
    <section className="panel"><h2>Create premium package</h2>
      <form className="form-grid" onSubmit={createPackage}>
        <label>Package name<input required value={pkgForm.name} onChange={e => setPkgForm({...pkgForm, name:e.target.value})}/></label>
        <label>Price (INR ₹)<input required type="number" step="0.01" min="1" value={pkgForm.amountRupees} onChange={e => setPkgForm({...pkgForm, amountRupees:e.target.value})}/></label>
        <label>Duration (days)<input required type="number" min="1" value={pkgForm.durationDays} onChange={e => setPkgForm({...pkgForm, durationDays:e.target.value})}/></label>
        <label>College (optional)<select value={pkgForm.collegeId} onChange={e => setPkgForm({...pkgForm, collegeId:e.target.value})}><option value="">All colleges</option>{colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Subject offering (optional)<select value={pkgForm.subjectOfferingId} onChange={e => setPkgForm({...pkgForm, subjectOfferingId:e.target.value})}><option value="">All subjects in college</option>{offerings.map(o => <option key={o.id} value={o.id}>{o.subject?.code ? `${o.subject.code} · ` : ''}{o.subject?.title || o.id}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={pkgForm.isActive} onChange={e => setPkgForm({...pkgForm, isActive:e.target.checked})}/>Active</label>
        <label className="wide">Description<textarea value={pkgForm.description} onChange={e => setPkgForm({...pkgForm, description:e.target.value})}/></label>
        <button className="primary">Create package</button>
      </form>
      <div className="table-wrap"><table><thead><tr><th>Package</th><th>Scope</th><th>Price</th><th>Duration</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {packages.map(pkg => <tr key={pkg.id}><td><strong>{pkg.name}</strong><span>{pkg.description || ''}</span></td><td>{pkg.subjectOffering?.subject?.title || (pkg.college?.name ? `${pkg.college.name} (All subjects)` : 'Platform-wide')}</td><td>₹{(pkg.amountPaise / 100).toFixed(2)}</td><td>{pkg.durationDays} days</td><td>{pkg.isActive ? 'Active' : 'Inactive'}</td><td><button onClick={() => togglePackage(pkg)}>{pkg.isActive ? 'Deactivate' : 'Activate'}</button></td></tr>)}
        {!packages.length ? <tr><td colSpan="6" className="empty">No premium packages configured.</td></tr> : null}
      </tbody></table></div>
    </section>
    <section className="panel"><h2>Payments</h2><div className="form-grid"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Student, order or payment ID"/><select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option>CAPTURED</option><option>PENDING</option><option>FAILED</option><option>REFUNDED</option><option>PARTIALLY_REFUNDED</option></select><button type="button" className="primary" onClick={load}>Filter</button></div>
      <div className="table-wrap"><table><thead><tr><th>Student</th><th>College</th><th>Package</th><th>Amount</th><th>Payment ID</th><th>Status</th><th>Date</th><th>Action</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><strong>{row.user?.fullName || '—'}</strong><span>{row.user?.email || row.user?.mobile || ''}</span></td><td>{row.college?.name || '—'}</td><td>{row.order?.package?.name || '—'}</td><td>₹{(row.amountPaise / 100).toFixed(2)}</td><td>{row.gatewayPaymentId}</td><td>{row.status}</td><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.status === 'CAPTURED' && !row.refund ? <button onClick={() => requestRefund(row)}>Request refund</button> : (row.refund ? row.refund.status : '—')}</td></tr>)}
        {!rows.length ? <tr><td colSpan="8" className="empty">No payments recorded.</td></tr> : null}
      </tbody></table></div>
    </section>
    <section className="panel"><h2>Refunds</h2>
      <div className="table-wrap"><table><thead><tr><th>Student</th><th>Package</th><th>Amount</th><th>Status</th><th>Reason</th><th>Date</th></tr></thead><tbody>
        {refunds.map(r => <tr key={r.id}><td>{r.payment?.user?.fullName || '—'}</td><td>{r.order?.package?.name || '—'}</td><td>₹{(r.amountPaise / 100).toFixed(2)}</td><td>{r.status}</td><td>{r.reason || '—'}</td><td>{new Date(r.createdAt).toLocaleString()}</td></tr>)}
        {!refunds.length ? <tr><td colSpan="6" className="empty">No refunds recorded.</td></tr> : null}
      </tbody></table></div>
    </section>
  </div>;
}

function Timetable() {
  const [rows, setRows] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [collegeBranches, setCollegeBranches] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [offerings, setOfferings] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({collegeId:'', collegeBranchId:'', semesterId:'', divisionId:'', subjectOfferingId:'', classType:'LECTURE', date:'', startTime:'09:00', endTime:'10:00', room:'', facultyName:'', practicalBatch:'', notes:''});
  const load = async () => {
    setError('');
    try {
      const [t, c, cb, s, d, o] = await Promise.all([
        api.list('timetable', {limit:100}),
        api.list('colleges', {limit:100}).catch(() => ({rows:[]})),
        api.list('college-branches', {limit:100}).catch(() => ({rows:[]})),
        api.list('semesters', {limit:100}).catch(() => ({rows:[]})),
        api.list('divisions', {limit:100}).catch(() => ({rows:[]})),
        api.list('subject-offerings', {limit:100}).catch(() => ({rows:[]})),
      ]);
      setRows(t.rows || []);
      setColleges(c.rows || []);
      setCollegeBranches(cb.rows || []);
      setSemesters(s.rows || []);
      setDivisions(d.rows || []);
      setOfferings(o.rows || []);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);
  const submit = async e => {
    e.preventDefault();
    setError('');
    try {
      await api.create('timetable', {...form, divisionId: form.divisionId || null, room: form.room || null, facultyName: form.facultyName || null, practicalBatch: form.practicalBatch || null, notes: form.notes || null});
      setForm({...form, room:'', facultyName:'', practicalBatch:'', notes:''});
      load();
    } catch (e) { setError(e.message); }
  };
  const remove = async id => {
    if (!window.confirm('Delete this timetable entry?')) return;
    try { await api.remove('timetable', id); load(); } catch (e) { setError(e.message); }
  };
  return <div><div className="page-heading"><div><p className="eyebrow">ACADEMICS</p><h1>Timetable</h1></div></div>{error ? <div className="alert error">{error}</div> : null}
    <section className="panel"><h2>Schedule class</h2><form className="form-grid" onSubmit={submit}>
      <label>College<select required value={form.collegeId} onChange={e => setForm({...form, collegeId:e.target.value, collegeBranchId:''})}><option value="">Select college...</option>{colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>College branch<select required value={form.collegeBranchId} onChange={e => setForm({...form, collegeBranchId:e.target.value, divisionId:''})}><option value="">Select branch...</option>{collegeBranches.filter(cb => !form.collegeId || cb.collegeId === form.collegeId).map(cb => <option key={cb.id} value={cb.id}>{cb.branch?.name || cb.id}</option>)}</select></label>
      <label>Semester<select required value={form.semesterId} onChange={e => setForm({...form, semesterId:e.target.value})}><option value="">Select semester...</option>{semesters.map(s => <option key={s.id} value={s.id}>{s.name || `Semester ${s.semesterNumber}`}</option>)}</select></label>
      <label>Division (optional)<select value={form.divisionId} onChange={e => setForm({...form, divisionId:e.target.value})}><option value="">All divisions</option>{divisions.filter(d => !form.collegeBranchId || d.collegeBranchId === form.collegeBranchId).map(d => <option key={d.id} value={d.id}>{d.name} ({d.academicYear})</option>)}</select></label>
      <label>Subject offering<select required value={form.subjectOfferingId} onChange={e => setForm({...form, subjectOfferingId:e.target.value})}><option value="">Select subject...</option>{offerings.map(o => <option key={o.id} value={o.id}>{o.subject?.title || o.id}</option>)}</select></label>
      <label>Class type<select value={form.classType} onChange={e => setForm({...form, classType:e.target.value})}><option>LECTURE</option><option>PRACTICAL</option><option>TUTORIAL</option><option>OTHER</option></select></label>
      <label>Date<input required type="date" value={form.date} onChange={e => setForm({...form, date:e.target.value})}/></label>
      <label>Start time<input required type="time" value={form.startTime} onChange={e => setForm({...form, startTime:e.target.value})}/></label>
      <label>End time<input required type="time" value={form.endTime} onChange={e => setForm({...form, endTime:e.target.value})}/></label>
      <label>Room<input value={form.room} onChange={e => setForm({...form, room:e.target.value})}/></label>
      <label>Faculty name<input value={form.facultyName} onChange={e => setForm({...form, facultyName:e.target.value})}/></label>
      <label>Practical batch<input value={form.practicalBatch} onChange={e => setForm({...form, practicalBatch:e.target.value})}/></label>
      <button className="primary">Add class</button>
    </form></section>
    <section className="panel"><div className="table-wrap"><table><thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Type</th><th>Room</th><th>Status</th><th>Action</th></tr></thead><tbody>
      {rows.map(row => <tr key={row.id}><td>{new Date(row.date).toLocaleDateString()}</td><td>{row.startTime}-{row.endTime}</td><td>{row.subjectOffering?.subject?.title || '—'}</td><td>{row.classType}</td><td>{row.room || '—'}</td><td>{row.status}</td><td><button className="danger" onClick={() => remove(row.id)}>Delete</button></td></tr>)}
      {!rows.length ? <tr><td colSpan="7" className="empty">No timetable entries scheduled.</td></tr> : null}
    </tbody></table></div></section>
  </div>;
}

function AuditLogs() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { api.auditLogs({limit:100}).then(data => setRows(data.rows || [])).catch(e => setError(e.message)); }, []);
  return <div><div className="page-heading"><div><p className="eyebrow">SECURITY</p><h1>Audit logs</h1></div></div>
    {error ? <div className="alert error">{error}</div> : null}
    <section className="panel"><div className="table-wrap"><table><thead><tr><th>Action</th><th>Entity</th><th>Actor</th><th>College</th><th>Time</th></tr></thead><tbody>
      {rows.map(row => <tr key={row.id}><td><strong>{row.action}</strong></td><td>{row.entityType}{row.entityId ? ` (${row.entityId.slice(0, 8)}...)` : ''}</td><td>{row.actor?.fullName || 'System'}</td><td>{row.college?.name || 'Global'}</td><td>{new Date(row.createdAt).toLocaleString()}</td></tr>)}
      {!rows.length ? <tr><td colSpan="5" className="empty">No audit logs recorded.</td></tr> : null}
    </tbody></table></div></section>
  </div>;
}

export default function App() {
  const [session,setSession]=useState(getSession());
  useEffect(()=>{if(!session)return;api.me().catch(e=>{if(e.status===401){saveSession(null);setSession(null);}});},[session]);
  useEffect(() => {
    const syncSession = () => setSession(getSession());
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);
  const logout=async()=>{const s=getSession();try{if(s?.refreshToken)await api.logout(s.refreshToken);}catch{}try{const browser=await getBrowserMessaging();if(browser?.token)await api.unregisterDeviceToken(browser.token);}catch{}try{await adminFirebaseSignOut();}catch{}saveSession(null);setSession(null);};
  if(!session) return <Routes><Route path="*" element={<Login onLogin={setSession}/>}/></Routes>;
  return <Layout session={session} onLogout={logout}><Routes>
    <Route path="/" element={<Dashboard session={session}/>}/>
    {Object.keys(schemas).map(resource=><Route key={resource} path={`/${resource}`} element={<ResourceScreen resource={resource}/>}/>)}
    <Route path="/academic-imports" element={<AcademicImports/>}/>
    <Route path="/materials" element={<Materials/>}/>
    <Route path="/notifications" element={<Notifications/>}/>
    <Route path="/payments" element={<Payments/>}/>
    <Route path="/timetable" element={<Timetable/>}/>
    <Route path="/audit-logs" element={<AuditLogs/>}/>
    <Route path="/users" element={<ResourceScreen resource="users"/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></Layout>;
}
