import { permanentRedirect } from "@/i18n/navigation";

/**
 * The payment page moved to /empezar; old /pagar links land there.
 */
export default async function PagarPage({
  params,
}: PageProps<"/[locale]/pagar">): Promise<null> {
  const { locale } = await params;
  permanentRedirect({ href: "/empezar", locale });
  return null;
}
