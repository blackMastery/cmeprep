/** Native select of the exams a free guide can be linked to. */
export function ExamSelect({
  exams,
  ...props
}: Omit<React.ComponentProps<"select">, "children" | "className"> & {
  exams: { id: string; name: string; isActive: boolean }[];
}) {
  return (
    <select
      className="h-10 w-full max-w-sm rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive"
      {...props}
    >
      <option value="">No exam (general guide)</option>
      {exams.map((exam) => (
        <option key={exam.id} value={exam.id}>
          {exam.name}
          {exam.isActive ? "" : " (not on sale)"}
        </option>
      ))}
    </select>
  );
}
