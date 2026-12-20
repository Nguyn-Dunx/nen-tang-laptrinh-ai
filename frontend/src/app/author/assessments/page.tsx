import { AssessmentDesk } from "@/features/assessment/assessment-desk";
export const metadata = { title: "Biên soạn bài tập và quiz" };
export default function Page() {
  return (
    <main id="main-content" className="page-container content-page">
      <AssessmentDesk admin={false} />
    </main>
  );
}
