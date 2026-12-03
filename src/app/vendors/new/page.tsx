import Link from 'next/link';
import { QueryBanner } from '@/components/query-banner';
import { VendorForm } from '@/components/vendor-form';

export const dynamic = 'force-dynamic';

type Search = { [key: string]: string | string[] | undefined };

export default async function NewVendorPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <p className="t-micro-cap uppercase text-ink-mute">Vendor registry</p>
        <h1 className="t-display-md text-ink">Add a vendor</h1>
        <p className="t-body-md text-ink-mute">
          Start with the name — compliance tracks from there. Attach W-9s,
          certificates of insurance, and invoices on the vendor page.
        </p>
      </header>
      <QueryBanner params={query} />
      <VendorForm />
      <p className="t-caption text-ink-mute">
        <Link href="/dashboard" className="text-primary hover:underline">
          ← Back to dashboard
        </Link>
      </p>
    </main>
  );
}