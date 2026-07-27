import ChangeViewer from "../change-viewer";

export default async function ClassPage({
  params,
}: {
  params: Promise<{ class: string }>;
}) {
  const { class: classSlug } = await params;
  return <ChangeViewer requestedClass={classSlug} />;
}
