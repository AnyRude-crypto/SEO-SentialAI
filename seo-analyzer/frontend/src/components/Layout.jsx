import { Link, useLocation } from 'react-router-dom'

export default function Layout({ children }) {
  const location = useLocation()

  const navItems = [
    { path: '/', label: 'SEO/GEO Analyzer', icon: '/img/ai.png' },
    { path: '/competitive', label: 'Competitive Analyzer', icon: '/img/comp-analyzer.png' },
    { path: '/visibility', label: 'AI Visibility', icon: '/img/history.png' },
    { path: '/history', label: 'History Analysis', icon: '/img/analyze.png' },
  ]

  return (
    <div className="min-h-screen pb-32">
      {/* Main Content with mac-open animation */}
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-mac-open">
        {children}
      </main>

      {/* Footer credit */}
      <p className="text-center text-navy font-medium pb-36 text-sm">
        Made with{' '}
        <img
          src="https://cdn-icons-png.flaticon.com/128/833/833472.png"
          alt="heart"
          className="inline w-3 h-3 mx-1"
        />{' '}
        by Team Orchids
      </p>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[700px] z-50 navbar-glass py-3 px-6">
        <ul className="flex items-center justify-center gap-10 md:gap-16 list-none m-0 p-0">
          {navItems.map(({ path, label, icon }) => {
            const isActive = location.pathname === path
            return (
              <li key={path} className="nav-item relative">
                <Link
                  to={path}
                  className={`block transition-transform duration-200 ${
                    isActive ? 'animate-bounce-nav' : 'hover:scale-110'
                  }`}
                >
                  <img
                    src={icon}
                    alt={label}
                    className={`w-10 h-10 md:w-12 md:h-12 transition-opacity ${
                      isActive ? 'opacity-100' : 'opacity-60 hover:opacity-100'
                    }`}
                  />
                </Link>
                <span className="nav-tooltip">{label}</span>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
