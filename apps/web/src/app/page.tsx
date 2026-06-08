export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-950 text-white">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold tracking-tight">
          Task<span className="text-violet-500">Flow</span>
        </h1>
        <p className="text-xl text-gray-400">
          Team task management, built right.
        </p>
        <div className="flex gap-4 justify-center mt-8">
          <a
            href="/login"
            className="px-6 py-3 bg-violet-600 hover:bg-violet-700 rounded-lg font-medium transition-colors"
          >
            Get Started
          </a>
        </div>
      </div>
    </main>
  );
}
