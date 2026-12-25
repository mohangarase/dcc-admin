export function GradientLoader({ message = 'Loading...', size = 'md', className = '' }) {
  const sizes = {
    sm: { outer: 'h-9 w-9', core: 'h-2.5 w-2.5' },
    md: { outer: 'h-14 w-14', core: 'h-3.5 w-3.5' },
    lg: { outer: 'h-16 w-16', core: 'h-4 w-4' },
  };
  const dim = sizes[size] || sizes.md;

  return (
    <div className={`flex items-center justify-center py-10 ${className}`}>
      <div className={`relative ${dim.outer} flex items-center justify-center`}>
        <div
          className="dcc-gradient-glow absolute -inset-1.5 rounded-full opacity-40 blur-md"
          aria-hidden="true"
        />
        <div
          className="dcc-gradient-ring relative h-full w-full rounded-full"
          role="status"
          aria-label={message}
        />
        <div
          className={`dcc-pulse-orb absolute ${dim.core} rounded-full bg-gradient-to-tr from-indigo-500 via-pink-500 to-cyan-400 shadow-sm`}
        />
      </div>
    </div>
  );
}
