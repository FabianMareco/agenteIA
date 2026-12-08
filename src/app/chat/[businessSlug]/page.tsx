import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicBusiness, greeting } from "@/lib/receptionist-service";
import { LANGUAGES, type Language } from "@/lib/constants";
import { ChatWindow } from "./chat-window";

export async function generateMetadata({ params }: PageProps<"/chat/[businessSlug]">): Promise<Metadata> {
  const { businessSlug } = await params;
  const business = await getPublicBusiness(businessSlug);
  return { title: business ? `Chat · ${business.name}` : "Chat", robots: { index: false } };
}

export default async function ChatPage({ params, searchParams }: PageProps<"/chat/[businessSlug]">) {
  const { businessSlug } = await params;
  const query = await searchParams;
  const business = await getPublicBusiness(businessSlug);
  if (!business) notFound();

  const requested = typeof query.lang === "string" ? (query.lang as Language) : undefined;
  const language: Language = requested && LANGUAGES.includes(requested) ? requested : business.languages[0] ?? "es";
  const embed = query.embed === "1";
  const greetings = Object.fromEntries(LANGUAGES.map((l) => [l, greeting(business, l)])) as Record<Language, string>;

  return (
    <main className={embed ? "h-screen" : "flex min-h-screen items-center justify-center p-4"}>
      <ChatWindow
        slug={business.slug}
        businessName={business.name}
        languages={business.languages}
        initialLanguage={language}
        greetings={greetings}
        embed={embed}
      />
    </main>
  );
}
