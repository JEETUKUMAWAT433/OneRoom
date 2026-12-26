import Footer from './Footer.jsx'
import Navbar from './Navbar.jsx'

export default function PublicLayout({ children, navigation = [], actions, className = '' }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar navigation={navigation} actions={actions} />
      <main className={`mx-auto w-full max-w-screen-2xl flex-1 px-4 py-8 sm:px-6 lg:px-8 ${className}`}>
        {children}
      </main>
      <Footer />
    </div>
  )
}
