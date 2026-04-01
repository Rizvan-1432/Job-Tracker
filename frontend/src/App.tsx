import { useEffect, useState } from 'react'
import './App.css'

type AuthResponse = {
  token: string
  user: {
    id: string
    email: string
  }
}

type Vacancy = {
  id: string
  title: string
  company: string
  status: string
  createdAt: string
  description: string | null
  notes: string | null
  jobUrl: string | null
}
type StatsResponse = {
  total: number
  byStatus: Array<{ status: string; count: number; percent: number }>
  averageDaysToInterview: number | null
}

const statuses = ['applied', 'test', 'interview', 'offer', 'rejected']

function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem('jt_token') ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [message, setMessage] = useState('')
  const [vacancies, setVacancies] = useState<Vacancy[]>([])
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [status, setStatus] = useState('applied')
  const [notes, setNotes] = useState('')
  const [jobUrl, setJobUrl] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editCompany, setEditCompany] = useState('')
  const [editStatus, setEditStatus] = useState('applied')
  const [editNotes, setEditNotes] = useState('')
  const [editJobUrl, setEditJobUrl] = useState('')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [stats, setStats] = useState<StatsResponse | null>(null)

  const loadVacancies = async (nextToken: string) => {
    const response = await fetch('/api/vacancies', {
      headers: { Authorization: `Bearer ${nextToken}` },
    })
    if (!response.ok) {
      throw new Error('Не удалось загрузить вакансии')
    }
    const data = (await response.json()) as { items: Vacancy[] }
    setVacancies(data.items)
  }

  const loadStats = async (nextToken: string) => {
    const response = await fetch('/api/stats', {
      headers: { Authorization: `Bearer ${nextToken}` },
    })
    if (!response.ok) {
      throw new Error('Не удалось загрузить статистику')
    }
    const data = (await response.json()) as StatsResponse
    setStats(data)
  }

  const handleAuth = async (mode: 'login' | 'register') => {
    setMessage('')
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      if (!response.ok) {
        const errorData = (await response.json()) as { message?: string }
        throw new Error(errorData.message ?? 'Ошибка авторизации')
      }

      if (mode === 'register') {
        setMessage('Регистрация успешна. Теперь войдите.')
        setAuthMode('login')
        return
      }

      const data = (await response.json()) as AuthResponse
      setToken(data.token)
      localStorage.setItem('jt_token', data.token)
      setMessage(`Вход выполнен: ${data.user.email}`)
      await loadVacancies(data.token)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const handleCreateVacancy = async () => {
    setMessage('')
    try {
      const response = await fetch('/api/vacancies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          company,
          status,
          notes,
          jobUrl: jobUrl || undefined,
        }),
      })
      if (!response.ok) {
        const errorData = (await response.json()) as { message?: string }
        throw new Error(errorData.message ?? 'Не удалось создать вакансию')
      }
      setTitle('')
      setCompany('')
      setStatus('applied')
      setNotes('')
      setJobUrl('')
      await loadVacancies(token)
      await loadStats(token)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const handleImportVacancy = async () => {
    setMessage('')
    try {
      if (!jobUrl.trim()) {
        throw new Error('Укажите ссылку на вакансию для импорта')
      }

      const response = await fetch('/api/vacancies/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jobUrl,
          status,
          titleFallback: title || undefined,
          companyFallback: company || undefined,
        }),
      })
      if (!response.ok) {
        const errorData = (await response.json()) as { message?: string }
        throw new Error(errorData.message ?? 'Не удалось импортировать вакансию')
      }

      setTitle('')
      setCompany('')
      setNotes('')
      setJobUrl('')
      await loadVacancies(token)
      await loadStats(token)
      setMessage('Вакансия импортирована по ссылке')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const handleDeleteVacancy = async (id: string) => {
    setMessage('')
    try {
      const response = await fetch(`/api/vacancies/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        throw new Error('Не удалось удалить вакансию')
      }
      await loadVacancies(token)
      await loadStats(token)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const startEdit = (item: Vacancy) => {
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditCompany(item.company)
    setEditStatus(item.status)
    setEditNotes(item.notes ?? '')
    setEditJobUrl(item.jobUrl ?? '')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditTitle('')
    setEditCompany('')
    setEditStatus('applied')
    setEditNotes('')
    setEditJobUrl('')
  }

  const handleUpdateVacancy = async (id: string) => {
    setMessage('')
    try {
      const response = await fetch(`/api/vacancies/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: editTitle,
          company: editCompany,
          status: editStatus,
          notes: editNotes,
          jobUrl: editJobUrl || undefined,
        }),
      })
      if (!response.ok) {
        throw new Error('Не удалось обновить вакансию')
      }
      cancelEdit()
      await loadVacancies(token)
      await loadStats(token)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const moveVacancyStatus = async (id: string, nextStatus: string) => {
    const current = vacancies.find((item) => item.id === id)
    if (!current || current.status === nextStatus) {
      return
    }

    setMessage('')
    try {
      const response = await fetch(`/api/vacancies/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: current.title,
          company: current.company,
          status: nextStatus,
          notes: current.notes ?? '',
          jobUrl: current.jobUrl ?? undefined,
        }),
      })
      if (!response.ok) {
        throw new Error('Не удалось изменить статус')
      }
      await loadVacancies(token)
      await loadStats(token)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  const handleLogout = () => {
    setToken('')
    setVacancies([])
    setStats(null)
    localStorage.removeItem('jt_token')
  }

  const handleExportCsv = async () => {
    setMessage('')
    try {
      const response = await fetch('/api/vacancies/export.csv', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        throw new Error('Не удалось экспортировать CSV')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'vacancies.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setMessage('CSV экспортирован')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Неизвестная ошибка')
    }
  }

  useEffect(() => {
    if (!token) {
      return
    }
    const load = async () => {
      try {
        await loadVacancies(token)
        await loadStats(token)
      } catch {
        setMessage('Сессия недействительна, войдите снова.')
        handleLogout()
      }
    }
    load()
  }, [token])

  const filteredVacancies = vacancies
    .filter((item) => (filterStatus === 'all' ? true : item.status === filterStatus))
    .filter((item) => {
      const query = searchTerm.trim().toLowerCase()
      if (!query) {
        return true
      }
      return (
        item.title.toLowerCase().includes(query) ||
        item.company.toLowerCase().includes(query)
      )
    })
  const vacancyByStatus = statuses.reduce<Record<string, Vacancy[]>>((acc, statusKey) => {
    acc[statusKey] = filteredVacancies.filter((item) => item.status === statusKey)
    return acc
  }, {})
  const analytics = stats?.byStatus ?? statuses.map((statusName) => ({
    status: statusName,
    count: 0,
    percent: 0,
  }))

  return (
    <main className="app">
      <h1>Job Tracker</h1>
      {!token ? (
        <section className="card">
          <h2>{authMode === 'login' ? 'Вход' : 'Регистрация'}</h2>
          <div className="form-grid">
            <input
              className="input"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              className="input"
              type="password"
              placeholder="Password (min 8)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button className="button" onClick={() => handleAuth(authMode)}>
              {authMode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </button>
            <button
              className="button button-secondary"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            >
              {authMode === 'login' ? 'Нет аккаунта? Регистрация' : 'Есть аккаунт? Вход'}
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="card">
            <h2>Новая вакансия</h2>
            <div className="form-grid">
              <input
                className="input"
                placeholder="Должность"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Компания"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <textarea
                className="input"
                placeholder="Заметки"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <input
                className="input"
                placeholder="Ссылка на вакансию (https://...)"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
              />
              <button className="button" onClick={handleCreateVacancy}>
                Добавить
              </button>
              <button className="button" onClick={handleImportVacancy}>
                Импорт по ссылке
              </button>
              <button className="button button-secondary" onClick={handleExportCsv}>
                Экспорт CSV
              </button>
              <button className="button button-secondary" onClick={handleLogout}>
                Выйти
              </button>
            </div>
          </section>

          <section className="card">
            <h2>Мои вакансии ({vacancies.length})</h2>
            <div className="analytics-grid">
              {analytics.map((item) => (
                <div key={item.status} className="analytics-item">
                  <div className="small">{item.status}</div>
                  <strong>{item.count}</strong>
                  <div className="small">{item.percent}%</div>
                </div>
              ))}
            </div>
            <div className="metric-row">
              <div className="analytics-item">
                <div className="small">Среднее время до интервью</div>
                <strong>
                  {stats?.averageDaysToInterview === null || stats?.averageDaysToInterview === undefined
                    ? 'н/д'
                    : `${stats.averageDaysToInterview} дн.`}
                </strong>
                <div className="small">по статусам interview/offer</div>
              </div>
            </div>
            <div className="filter-row">
              <label htmlFor="status-filter">Фильтр по статусу:</label>
              <select
                id="status-filter"
                className="input"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">all</option>
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Поиск по должности или компании"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="kanban">
              {statuses.map((statusKey) => (
                <div
                  key={statusKey}
                  className="kanban-column"
                  data-testid={`kanban-column-${statusKey}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggingId) {
                      void moveVacancyStatus(draggingId, statusKey)
                      setDraggingId(null)
                    }
                  }}
                >
                  <h3>
                    {statusKey} ({vacancyByStatus[statusKey]?.length ?? 0})
                  </h3>
                  <div className="vacancy-list">
                    {(vacancyByStatus[statusKey] ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="vacancy-item"
                        data-testid={`vacancy-card-${item.id}`}
                        draggable={editingId !== item.id}
                        onDragStart={() => setDraggingId(item.id)}
                        onDragEnd={() => setDraggingId(null)}
                      >
                        {editingId === item.id ? (
                          <div className="edit-grid">
                            <input
                              className="input"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Должность"
                            />
                            <input
                              className="input"
                              value={editCompany}
                              onChange={(e) => setEditCompany(e.target.value)}
                              placeholder="Компания"
                            />
                            <select
                              className="input"
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value)}
                            >
                              {statuses.map((statusItem) => (
                                <option key={statusItem} value={statusItem}>
                                  {statusItem}
                                </option>
                              ))}
                            </select>
                            <textarea
                              className="input"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Заметки"
                            />
                            <input
                              className="input"
                              value={editJobUrl}
                              onChange={(e) => setEditJobUrl(e.target.value)}
                              placeholder="Ссылка на вакансию"
                            />
                            <div className="action-row">
                              <button className="button" onClick={() => handleUpdateVacancy(item.id)}>
                                Сохранить
                              </button>
                              <button className="button button-secondary" onClick={cancelEdit}>
                                Отмена
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <strong>{item.title}</strong> - {item.company}
                            </div>
                            {item.notes && <div className="small">Notes: {item.notes}</div>}
                            {item.jobUrl && (
                              <a className="small link" href={item.jobUrl} target="_blank" rel="noreferrer">
                                {item.jobUrl}
                              </a>
                            )}
                            <div className="small">Перетащи карточку в другую колонку</div>
                            <div className="action-row">
                              <button className="button button-secondary" onClick={() => startEdit(item)}>
                                Изменить
                              </button>
                              <button
                                className="button button-danger"
                                onClick={() => handleDeleteVacancy(item.id)}
                              >
                                Удалить
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {filteredVacancies.length === 0 && <p>По выбранному фильтру вакансий нет.</p>}
          </section>
        </>
      )}

      {message && (
        <div className={`card ${message.includes('успеш') || message.includes('Вход') ? 'success' : 'error'}`}>
          <p>{message}</p>
        </div>
      )}
    </main>
  )
}

export default App
