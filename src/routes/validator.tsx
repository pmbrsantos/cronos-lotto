import { createFileRoute } from "@tanstack/react-router";
import { Check, ExternalLink, ShieldCheck } from "lucide-react";
import { PageHeader, Panel } from "@/components/lotto";
import { STAKE_URL } from "@/lib/api";

export const Route = createFileRoute("/validator")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Our Validator: CROnquerorsNode — CRO Lotto" },
      { name: "description", content: "Stake CRO with CROnquerorsNode, the Cronos POS Validator powering CRO Lotto. 5% commission, auto-restaking, weekly free lottery." },
      { property: "og:title", content: "CROnquerorsNode — CRO Lotto Validator" },
      { property: "og:description", content: "Meet the validator powering CRO Lotto and start staking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Validator,
});

const WHY = [
  "Long Time Supporter and Ambassador",
  "25y+ Career in IT including Sysadmin",
  "Active in Testnets",
  "Skin in the game: 3.5M+ CRO self-delegated",
  "Weekly Free Lottery",
  "Automatic Restaking with REStake.App",
  "Reasonable 5% commission",
];
const SOCIAL = [
  ["Telegram", "https://t.me/pmbrsantos"],
  ["X (Twitter)", "https://x.com/SantoshiOG"],
  ["Instagram", "https://www.instagram.com/pmbrsantos/"],
  ["Reddit", "https://www.reddit.com/user/pmbrsantos/"],
];

function Validator() {
  return (
    <>
      <PageHeader title="Our Validator" subtitle="Meet the validator powering CRO Lotto" />
      <div className="mx-auto max-w-4xl space-y-6 px-4 pb-16">
        <Panel className="text-center">
          <span className="bg-gold mx-auto grid h-16 w-16 place-items-center rounded-2xl text-primary-foreground"><ShieldCheck className="h-8 w-8" /></span>
          <h2 className="mt-4 text-2xl font-bold">CROnquerorsNode</h2>
          <p className="text-muted-foreground">Cronos POS Validator</p>
          <a href={STAKE_URL} target="_blank" rel="noreferrer" className="bg-gold shadow-gold mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-primary-foreground">
            Stake Now <ExternalLink className="h-4 w-4" />
          </a>
        </Panel>
        <Panel>
          <h2 className="text-xl font-bold">Why choose CROnquerorsNode for CRO Staking?</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {WHY.map((w) => <li key={w} className="flex gap-2 text-sm"><Check className="h-5 w-5 shrink-0 text-primary" />{w}</li>)}
          </ul>
        </Panel>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SOCIAL.map(([n, u]) => (
            <a key={n} href={u} target="_blank" rel="noreferrer" className="rounded-2xl border bg-card p-4 text-center transition-colors hover:border-primary/50">
              <div className="font-semibold">{n}</div><div className="text-xs text-muted-foreground">Follow us</div>
            </a>
          ))}
        </div>
      </div>
    </>
  );
}
