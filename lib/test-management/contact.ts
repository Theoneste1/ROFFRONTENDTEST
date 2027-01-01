import { CAMP_CONTACT } from "@/lib/camp-invitations/rules";
import { SITE } from "@/lib/site/content";

/** Who students contact about a test (owner 2027-01-01): Theoneste, on WhatsApp, by e-mail or on Instagram. */
export const TESTS_CONTACT = {
  name: CAMP_CONTACT.name,
  phone: CAMP_CONTACT.phone,
  whatsapp: CAMP_CONTACT.whatsapp,
  email: "theoneste.n@rwandaolympiadfoundation.org",
  instagram: SITE.social.instagram,
} as const;
