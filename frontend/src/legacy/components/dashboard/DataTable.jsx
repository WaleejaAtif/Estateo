import { TableSkeleton } from "../common/Skeleton";
import EmptyState from "../common/EmptyState";

export default function DataTable({
  columns = [], // [{ key, label, render?: (row) => JSX, align?: "left" | "center" | "right" }]
  data = [],
  loading = false,
  rowKey = "_id",
  emptyTitle = "No Data Available",
  emptyDescription = "There are currently no records to display.",
  emptyActionLabel = "",
  onEmptyAction,
  onRowClick,
}) {
  if (loading) {
    return <TableSkeleton columns={columns.length || 5} rows={6} />;
  }

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <EmptyState
        icon="◈"
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  const getKey = (row, index) => {
    if (typeof rowKey === "function") return rowKey(row, index);
    return row?.[rowKey] || row?.id || `row-${index}`;
  };

  return (
    <div className="tn-table-wrap">
      <table className="tn-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ textAlign: col.align || "left" }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.map((row, rowIndex) => (
            <tr
              key={getKey(row, rowIndex)}
              className={onRowClick ? "is-clickable" : ""}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((col) => {
                const cellValue = col.render
                  ? col.render(row, rowIndex)
                  : row?.[col.key] ?? "—";

                return (
                  <td
                    key={col.key}
                    style={{ textAlign: col.align || "left" }}
                  >
                    {cellValue}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}