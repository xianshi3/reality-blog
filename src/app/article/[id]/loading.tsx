export default function ArticleLoading() {
  return (
    <div className="min-h-screen py-8">
      <div className="max-w-4xl mx-auto px-4 space-y-6">
        <div className="skeleton-block mx-auto" style={{ height: 460, maxWidth: 900 }} />
      </div>
    </div>
  );
}
