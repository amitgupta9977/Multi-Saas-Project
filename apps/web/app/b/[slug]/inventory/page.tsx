export default async function InventoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Inventory &amp; POS Billing — {slug}</h1>
      <p className="mt-2 text-sm text-gray-500">
        Routing verified. Yahan stock alerts, GST billing aur udhaar ledger aayega.
      </p>
    </main>
  );
}