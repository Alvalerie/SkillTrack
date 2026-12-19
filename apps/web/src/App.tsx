import { useMemo, useState } from 'react'
import './App.css'

import { useEffect } from 'react'
import { useAuth } from './context/AuthContext'
import { courseApi, enrollmentApi } from './services/api'
import type { Course, Enrollment } from './types'

type DisplayCourse = Course & {
  enrollment?: Enrollment
  progress: number
  color: string
  icon: string
  durationLabel: string
}

function decorate(course: Course, enrollment?: Enrollment): DisplayCourse {
  const category = course.category.toLowerCase()
  const [color, icon] = category.includes('design') ? ['orange', '✳']
    : category.includes('data') ? ['blue', '⌘']
    : category.includes('development') ? ['violet', '</>'] : ['green', '✦']
  return { ...course, enrollment, color, icon,
    progress: enrollment?.progressPercent ?? 0,
    durationLabel: `${Math.floor(course.duration / 60)}h ${course.duration % 60}m`,
  }
}

const navigation = [
  { label: 'Dashboard', icon: '▦' },
  { label: 'My Learning', icon: '▤' },
  { label: 'Explore Courses', icon: '⌕' },
  { label: 'Achievements', icon: '♜' },
]

function App() {
  const { user, logout } = useAuth()
  const [catalog, setCatalog] = useState<Course[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([courseApi.getAll(), enrollmentApi.getMyEnrollments()])
      .then(([courses, learning]) => {
        if (cancelled) return
        setCatalog(courses.data)
        setEnrollments(learning.data)
        setError('')
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load dashboard')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reload])

  const filteredCourses = useMemo(() => {
    const search = query.trim().toLowerCase()
    const byCourse = new Map(enrollments.map(e => [e.courseId, e]))
    let result = activeNav === 'My Learning' || activeNav === 'Achievements'
      ? enrollments.filter(e => activeNav !== 'Achievements' || e.completed)
          .map(e => decorate(e.course, e))
      : catalog.map(c => decorate(c, byCourse.get(c.id)))
    result = result.filter(c => [c.title, c.category, c.description].some(v => v.toLowerCase().includes(search)))
    return activeNav === 'Dashboard' && !showAll && !search ? result.slice(0, 3) : result
  }, [activeNav, catalog, enrollments, query, showAll])

  const completedCount = enrollments.filter(e => e.completed).length
  const startedCount = enrollments.filter(e => e.progressPercent > 0 && !e.completed).length
  const overallProgress = Math.round(enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / Math.max(enrollments.length, 1))
  const initials = user?.name.trim().split(/\s+/).slice(0, 2).map(n => n[0]?.toUpperCase()).join('') || 'ST'

  async function continueCourse(course: DisplayCourse) {
    if (busy || loading || error) return
    setBusy(true)
    setNotice('')
    try {
      if (!course.enrollment) {
        const response = await enrollmentApi.enroll(course.id)
        setEnrollments(current => [...current.filter(e => e.courseId !== course.id), response.data])
        setNotice(`Enrolled in ${course.title}.`)
      } else if (course.enrollment.completed) {
        setNotice(`You've completed ${course.title}. Great work!`)
      } else {
        const response = await enrollmentApi.updateProgress(course.enrollment.id, Math.min(course.progress + 5, 100))
        setEnrollments(current => current.map(e => e.id === response.data.id ? response.data : e))
        setNotice(`Progress updated for ${course.title}.`)
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update learning')
    } finally {
      setBusy(false)
    }
  }

  function navigate(label: string) {
    setActiveNav(label)
    setQuery('')
    setShowAll(label !== 'Dashboard')
    setNotice('')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          href="#dashboard"
          className="brand"
          onClick={(event) => {
            event.preventDefault()
            navigate('Dashboard')
          }}
        >
          <span className="brand-mark">S</span>
          <span>skill<span className="brand-accent">track</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`nav-item ${activeNav === item.label ? 'active' : ''}`}
              onClick={() => navigate(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.label === 'Achievements' && completedCount > 0 && (
                <span className="nav-count">{completedCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="upgrade-card">
          <span className="upgrade-icon">✦</span>
          <h3>Invest in yourself</h3>
          <p>Build new skills, one lesson at a time.</p>
          <button
            type="button"
            className="upgrade-button"
            onClick={() => {
              navigate('Explore Courses')
              setNotice('Explore courses and find your next skill.')
            }}
          >
            Find a course <span>↗</span>
          </button>
        </div>

        <button
          className="profile"
          type="button"
          onClick={() => setProfileOpen(open => !open)}
          aria-expanded={profileOpen}
        >
          <span className="avatar">{initials}</span>
          <span className="profile-copy">
            <strong>{user?.name}</strong>
            <small>{user?.role}</small>
          </span>
          <span className="profile-menu">···</span>
        </button>
        {profileOpen && <button type="button" className="upgrade-button" onClick={logout}>Log out</button>}
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{activeNav}</strong>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search courses..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search courses"
              />
              <kbd> / </kbd>
            </label>
            <button
              type="button"
              className="icon-button notification-button"
              aria-label="Notifications"
              onClick={() => setNotice('You are all caught up. No new notifications.')}
            >
              ♧
              <span className="notification-dot" />
            </button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span /> YOUR LEARNING SPACE</div>
              <h1>
                Keep growing, <span className="heading-accent">one skill at a time.</span>
              </h1>
              <p className="page-subtitle">
                Every lesson moves you closer to the person you want to become.
              </p>
            </div>
            <div className="date-chip">
              <span>◷</span> Your learning dashboard
            </div>
          </section>

          {notice && (
            <div className="notice" role="status">
              <span>✓</span>
              <p>{notice}</p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setNotice('')}
              >
                ×
              </button>
            </div>
          )}

          <section className="stats-grid" aria-label="Learning statistics">
            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon purple-icon">▤</span>
                <span className="stat-label">Enrolled courses</span>
              </div>
              <div className="stat-value">{loading || error ? '—' : enrollments.length}</div>
              <div className="stat-foot">Courses in your library</div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon blue-icon">◴</span>
                <span className="stat-label">In progress</span>
              </div>
              <div className="stat-value">{loading || error ? '—' : startedCount}</div>
              <div className="stat-foot">Keep the momentum going</div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon green-icon">✓</span>
                <span className="stat-label">Completed</span>
              </div>
              <div className="stat-value">{loading || error ? '—' : completedCount}</div>
              <div className="stat-foot">Milestones reached</div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon orange-icon">↗</span>
                <span className="stat-label">Overall progress</span>
              </div>
              <div className="stat-value">{loading || error ? '—' : `${overallProgress}%`}</div>
              <div className="mini-progress">
                <span style={{ width: `${overallProgress}%` }} />
              </div>
            </article>
          </section>

          <section className="learning-banner">
            <div className="banner-copy">
              <span className="banner-kicker">YOUR NEXT CHAPTER</span>
              <h2>Small steps. Serious skills.</h2>
              <p>
                Consistency beats intensity. Pick up where you left off
                and keep building your future.
              </p>
              <button
                type="button"
                className="banner-button"
                onClick={() => navigate('My Learning')}
              >
                Continue learning <span>→</span>
              </button>
            </div>
            <div className="banner-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="art-center">S<span>+</span></div>
              <span className="floating-symbol symbol-one">✦</span>
              <span className="floating-symbol symbol-two">⌘</span>
              <span className="floating-symbol symbol-three">↗</span>
            </div>
          </section>

          <section className="courses-section">
            <div className="section-heading">
              <div>
                <span className="section-kicker">BUILD YOUR FUTURE</span>
                <h2>
                  {activeNav === 'My Learning'
                    ? 'Pick up where you left off'
                    : activeNav === 'Explore Courses'
                      ? 'Explore your possibilities'
                      : activeNav === 'Achievements'
                        ? 'Your achievements'
                        : 'Courses for you'}
                </h2>
                <p>
                  {activeNav === 'My Learning'
                    ? 'Your enrolled courses are here.'
                    : activeNav === 'Explore Courses'
                      ? 'Find something new to learn.'
                      : activeNav === 'Achievements'
                        ? 'Every completed course is progress worth celebrating.'
                        : 'Discover published courses and build your skills.'}
                </p>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  if (activeNav !== 'Explore Courses') {
                    navigate('Explore Courses')
                  } else {
                    setShowAll(true)
                    setQuery('')
                    setNotice('Showing all published courses.')
                  }
                }}
              >
                View all courses <span>→</span>
              </button>
            </div>

            {loading ? (
              <div className="empty-state" role="status">Loading courses...</div>
            ) : error ? (
              <div className="empty-state" role="alert">
                <p>{error}</p>
                <button className="course-button" onClick={() => { setLoading(true); setReload(n => n + 1) }}>Retry</button>
              </div>
            ) : filteredCourses.length > 0 ? (
              <div className="course-grid">
                {filteredCourses.map((course) => (
                  <article className="course-card" key={course.id}>
                    <div className={`course-art ${course.color}`}>
                      <span className="course-art-icon">{course.icon}</span>
                      <span className="course-category">{course.category}</span>
                      <span className="art-decoration art-decoration-one" />
                      <span className="art-decoration art-decoration-two" />
                    </div>

                    <div className="course-body">
                      <div className="course-meta">
                        <span>◷ {course.durationLabel}</span>
                        <span>{course.level}</span>
                      </div>
                      <h3>{course.title}</h3>
                      <p className="instructor">{course.description}</p>

                      <div className="course-progress-label">
                        <span>
                          {!course.enrollment
                            ? 'Not enrolled'
                            : course.progress === 0
                            ? 'Not started'
                            : course.progress === 100
                              ? 'Completed'
                              : 'Your progress'}
                        </span>
                        <strong>{course.progress}%</strong>
                      </div>
                      <div
                        className="progress-track"
                        role="progressbar"
                        aria-label={`${course.title} progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={course.progress}
                      >
                        <span
                          style={{ width: `${course.progress}%` }}
                          className={course.progress === 100 ? 'complete-fill' : ''}
                        />
                      </div>

                      <button
                        type="button"
                        className="course-button"
                        disabled={busy}
                        onClick={() => void continueCourse(course)}
                      >
                        {!course.enrollment
                          ? 'Enroll now'
                          : course.progress === 0
                          ? 'Start course'
                          : course.progress >= 100
                            ? 'View completion'
                            : 'Continue learning'}
                        <span>→</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <span>⌕</span>
                <h3>No courses found</h3>
                <p>Try another search or explore a different learning path.</p>
                <button
                  type="button"
                  className="course-button"
                  onClick={() => {
                    setQuery('')
                    navigate('Explore Courses')
                  }}
                >
                  Explore courses →
                </button>
              </div>
            )}
          </section>

          <footer className="footer">
            <span>© 2026 SkillTrack</span>
            <span>Learn something. Become something.</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
