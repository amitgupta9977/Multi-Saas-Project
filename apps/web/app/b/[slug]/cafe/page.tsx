export default async function CafePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Cafe QR &amp; Orders — {slug}</h1>
      <p className="mt-2 text-sm text-gray-500">
        Routing verified. Yahan table QR menu, prepayment aur live kitchen queue aayegi.
      </p>
    </main>
  );
}