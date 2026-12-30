import { ProofSharePage } from "@/features/proofs";

export default async function Proof({ params }: PageProps<"/proof/[id]">) {
  const { id } = await params;
  return (
    <main className="px-4 pt-6 pb-16 sm:pt-10">
      <ProofSharePage id={id} />
    </main>
  );
}
