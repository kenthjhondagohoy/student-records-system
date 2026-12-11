
import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import './App.css';

const ADMIN_UID = 'f9e9c3f3-51b4-42c5-b3eb-747f09f4e440';

const emptyForm = {
  student_no: '',
  first_name: '',
  last_name: '',
  year_level: '',
  email: '',
  course_id: '',
};

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Check administrator login
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user;

      if (currentUser?.id === ADMIN_UID) {
        setUser(currentUser);
      } else if (currentUser) {
        supabase.auth.signOut();
        setMessage('Access denied. Administrator account required.');
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user;

      if (currentUser?.id === ADMIN_UID) {
        setUser(currentUser);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load records after login
  useEffect(() => {
    if (user) {
      loadStudents();
      loadCourses();
    }
  }, [user]);

  // Administrator login
  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
    } else if (data.user.id !== ADMIN_UID) {
      await supabase.auth.signOut();
      setMessage('Access denied. Administrator account required.');
    }

    setLoading(false);
  }

  // Get students
  async function loadStudents() {
    setLoading(true);

    const { data, error } = await supabase
      .from('students')
      .select('*, courses(course_code, course_name)')
      .order('student_no');

    if (error) {
      setMessage(error.message);
    } else {
      setStudents(data || []);
    }

    setLoading(false);
  }

  // Get courses
  async function loadCourses() {
    const { data, error } = await supabase
      .from('courses')
      .select('course_id, course_code, course_name')
      .order('course_name');

    if (error) {
      setMessage(error.message);
    } else {
      setCourses(data || []);
    }
  }

  // Open Add Student form
  function openAddForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setMessage('');
    setShowForm(true);
  }

  // Open Edit Student form
  function openEditForm(student) {
    setEditingId(student.Student_id);

    setForm({
      student_no: student.student_no || '',
      first_name: student.first_name || '',
      last_name: student.last_name || '',
      year_level: String(student.year_level || ''),
      email: student.email || '',
      course_id: String(student.course_id || ''),
    });

    setMessage('');
    setShowForm(true);
  }

  // Add or Update Student
  async function handleAddStudent(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    const studentData = {
      student_no: form.student_no.trim(),
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      year_level: Number(form.year_level),
      email: form.email.trim(),
      course_id: Number(form.course_id),
    };

    try {
      let result;

      if (editingId !== null) {
        result = await supabase
          .from('students')
          .update(studentData)
          .eq('Student_id', editingId)
          .select();
      } else {
        result = await supabase
          .from('students')
          .insert([studentData])
          .select();
      }

      if (result.error) {
        setMessage(result.error.message);
      } else if (
        editingId !== null &&
        (!result.data || result.data.length === 0)
      ) {
        setMessage('No student was updated. Check permissions.');
      } else {
        setMessage(
          editingId !== null
            ? 'Student updated successfully!'
            : 'Student added successfully!'
        );

        setForm({ ...emptyForm });
        setEditingId(null);
        setShowForm(false);

        await loadStudents();
      }
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  // DELETE STUDENT
  async function handleDeleteStudent(student) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${student.first_name} ${student.last_name}?`
    );

    if (!confirmed) return;

    setMessage('');

    const { data, error } = await supabase
      .from('students')
      .delete()
      .eq('Student_id', student.Student_id)
      .select();

    if (error) {
      setMessage('Delete failed: ' + error.message);
    } else if (!data || data.length === 0) {
      setMessage(
        'Student was not deleted. Check your permissions.'
      );
    } else {
      setMessage('Student deleted successfully!');
      await loadStudents();
    }
  }

  // Close form
  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setMessage('');
  }

  // Sign out
  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
    setStudents([]);
    setCourses([]);
    setEmail('');
    setPassword('');
    setSearch('');
    setMessage('');
    setShowForm(false);
    setEditingId(null);
  }

  // Search students
  const filteredStudents = students.filter((student) => {
    const searchText = search.toLowerCase();

    return (
      student.student_no?.toLowerCase().includes(searchText) ||
      student.first_name?.toLowerCase().includes(searchText) ||
      student.last_name?.toLowerCase().includes(searchText) ||
      student.email?.toLowerCase().includes(searchText) ||
      student.courses?.course_name?.toLowerCase().includes(searchText)
    );
  });

  // Login page
  if (!user) {
    return (
      <div className="login-container">
        <div className="login-card">
          <div className="login-icon">🎓</div>
          <h1>Student Records System</h1>
          <p className="subtitle">Administrator Login</p>

          <form onSubmit={handleLogin}>
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Password</label>
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {message && <p className="error-message">{message}</p>}

            <button type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="footer-text">
            Student Records Management System
          </p>
        </div>
      </div>
    );
  }

  // Administrator dashboard
  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <h1>🎓 Student Records System</h1>
          <p>Administrator Dashboard</p>
        </div>

        <button className="logout-button" onClick={handleLogout}>
          Sign Out
        </button>
      </header>

      <main className="dashboard-content">
        <section className="welcome-section">
          <div>
            <h2>Welcome, Administrator!</h2>
            <p>Manage your student records in one place.</p>
          </div>

          <span>Signed in as: {user.email}</span>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Students</span>
            <h2>{students.length}</h2>
          </div>

          <div className="stat-card">
            <span>Displayed Records</span>
            <h2>{filteredStudents.length}</h2>
          </div>
        </section>

        <section className="records-section">
          <div className="records-heading">
            <div>
              <h2>Student Records</h2>
              <p>View and manage registered students.</p>
            </div>

            <div className="records-actions">
              <button onClick={openAddForm}>
                + Add Student
              </button>

              <button onClick={loadStudents} disabled={loading}>
                {loading ? 'Loading...' : 'Refresh Records'}
              </button>
            </div>
          </div>

          {message && (
            <p className="status-message">{message}</p>
          )}

          {/* Add or Edit Form */}
          {showForm && (
            <form className="student-form" onSubmit={handleAddStudent}>
              <h2>
                {editingId !== null ? 'Edit Student' : 'Add New Student'}
              </h2>

              <label>Student Number</label>
              <input
                type="text"
                placeholder="Example: 2026-031"
                value={form.student_no}
                onChange={(e) =>
                  setForm({ ...form, student_no: e.target.value })
                }
                required
              />

              <label>First Name</label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) =>
                  setForm({ ...form, first_name: e.target.value })
                }
                required
              />

              <label>Last Name</label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) =>
                  setForm({ ...form, last_name: e.target.value })
                }
                required
              />

              <label>Year Level</label>
              <select
                value={form.year_level}
                onChange={(e) =>
                  setForm({ ...form, year_level: e.target.value })
                }
                required
              >
                <option value="">Select Year Level</option>
                <option value="1">First Year</option>
                <option value="2">Second Year</option>
                <option value="3">Third Year</option>
                <option value="4">Fourth Year</option>
              </select>

              <label>Email Address</label>
              <input
                type="email"
                placeholder="student@email.com"
                value={form.email}
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
                required
              />

              <label>Course</label>
              <select
                value={form.course_id}
                onChange={(e) =>
                  setForm({ ...form, course_id: e.target.value })
                }
                required
              >
                <option value="">Select Course</option>

                {courses.map((course) => (
                  <option
                    key={course.course_id}
                    value={course.course_id}
                  >
                    {course.course_code} - {course.course_name}
                  </option>
                ))}
              </select>

              <div className="form-actions">
                <button type="submit" disabled={saving}>
                  {saving
                    ? 'Saving...'
                    : editingId !== null
                      ? 'Update Student'
                      : 'Save Student'}
                </button>

                <button
                  type="button"
                  className="cancel-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Search */}
          <input
            className="search-input"
            type="text"
            placeholder="Search student number, name, email, or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* Student Records Table */}
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Student No.</th>
                  <th>First Name</th>
                  <th>Last Name</th>
                  <th>Course</th>
                  <th>Year</th>
                  <th>Email</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.Student_id}>
                    <td>{student.student_no}</td>
                    <td>{student.first_name}</td>
                    <td>{student.last_name}</td>
                    <td>
                      {student.courses?.course_name || 'Not assigned'}
                    </td>
                    <td>{student.year_level}</td>
                    <td>{student.email}</td>

                    <td>
                      <button
                        type="button"
                        className="edit-button"
                        onClick={() => openEditForm(student)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => handleDeleteStudent(student)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}

                {!loading && filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan="7" className="empty-message">
                      No student records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
