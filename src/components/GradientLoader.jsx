export function GradientLoader({ message = 'Loading...', size = 'md', className = '' }) {
  const sizes = {
    sm: { outer: 'h-9 w-9', core: 'h-2.5 w-2.5' },
    md: { outer: 'h-14 w-14', core: 'h-3.5 w-3.5' },
    lg: { outer: 'h-16 w-16', core: 'h-4 w-4' },
  };
  const dim = sizes[size] || sizes.md;

  return (
    <div className={`flex flex-col items-center justify-center gap-3.5 py-10 ${className}`}>
      <div className={`relative ${dim.outer} flex items-center justify-center`}>
        {/* Soft colorful ambient glow */}
        <div
          className="dcc-gradient-glow absolute -inset-1.5 rounded-full opacity-35 blur-md"
          aria-hidden="true"
        />
        {/* True-cutout rotating rainbow conic gradient spinner */}
        <div
          className="dcc-gradient-ring relative h-full w-full rounded-full"
          role="status"
          aria-label={message}
        />
        {/* Center pulsing gradient core */}
        <div
          className={`dcc-pulse-orb absolute ${dim.core} rounded-full bg-gradient-to-tr from-indigo-500 via-pink-500 to-cyan-400 shadow-sm`}
        />
      </div>

      {message && (
        <div className="flex flex-col items-center gap-1.5">
          <p className="bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-cyan-500 bg-clip-text text-sm font-semibold text-transparent dark:from-indigo-400 dark:via-pink-400 dark:to-cyan-300">
            {message}
          </p>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="dcc-dot h-1.5 w-1.5 rounded-full bg-indigo-500" style={{ animationDelay: '0ms' }} />
            <span className="dcc-dot h-1.5 w-1.5 rounded-full bg-pink-500" style={{ animationDelay: '150ms' }} />
            <span className="dcc-dot h-1.5 w-1.5 rounded-full bg-amber-400" style={{ animationDelay: '300ms' }} />
            <span className="dcc-dot h-1.5 w-1.5 rounded-full bg-cyan-400" style={{ animationDelay: '450ms' }} />
          </div>
        </div>
      )}
    </div>
  );
}
