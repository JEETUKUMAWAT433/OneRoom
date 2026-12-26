export default function Footer({ children, className = '' }) {
  return (
    <footer className={`border-t border-line px-4 py-8 text-ink-muted sm:px-6 lg:px-8 ${className}`}>
      <div className="mx-auto w-full max-w-screen-2xl">
        {children}
        <div className="mt-8 border-t border-current/10 pt-5 text-center text-xs sm:text-left">
          © {new Date().getFullYear()} OneRoom. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
