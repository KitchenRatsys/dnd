import { Header } from '../components/ui';

export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <>
      <Header title={title} />
      <div className="empty">{note}</div>
    </>
  );
}
