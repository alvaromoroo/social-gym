import { permanentRedirect } from "@/i18n/navigation";

/**
 * Memberships now live on /pagar, the single online payment page. Old links
 * and bookmarks land there: /membresias -> /pagar, /en/memberships -> /en/pay.
 */
export default async function MembresiasPage({
  params,
}: PageProps<"/[locale]/membresias">): Promise<null> {
  const { locale } = await params;
  permanentRedirect({ href: "/pagar", locale });
  return null;
}
