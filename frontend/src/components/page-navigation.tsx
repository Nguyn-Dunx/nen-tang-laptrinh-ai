export function PageNavigation({
  page,
  size,
  totalElements,
  onPage,
}: {
  page: number;
  size: number;
  totalElements: number;
  onPage: (page: number) => void;
}) {
  const totalPages = Math.ceil(totalElements / size);
  if (totalPages < 2 && page === 0) return null;
  return (
    <nav className="admin-markdown-actions" aria-label="Phân trang">
      <button
        className="button button-secondary"
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        Trang trước
      </button>
      <span>Trang {page + 1}</span>
      <button
        className="button button-secondary"
        type="button"
        disabled={page + 1 >= totalPages}
        onClick={() => onPage(page + 1)}
      >
        Trang sau
      </button>
    </nav>
  );
}
