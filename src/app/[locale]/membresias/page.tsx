import { permanentRedirect } from "@/i18n/navigation";

/**
 * Memberships now live on /empezar, the single online payment page. Old links
 * and bookmarks land there: /membresias -> /empezar, /en/memberships -> /en/pay.
 */
export default async function MembresiasPage({
  params,
}: PageProps<"/[locale]/membresias">): Promise<null> {
  const { locale } = await params;
  permanentRedirect({ href: "/empezar", locale });
  return null;
}
