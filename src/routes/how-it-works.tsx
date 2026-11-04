import { createFileRoute } from "@tanstack/react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageHeader, Panel, PrizeTierBar } from "@/components/lotto";
import { TIERS } from "@/lib/api";

export const Route = createFileRoute("/how-it-works")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "How It Works — CRO Lotto" },
      { name: "description", content: "Learn how CRO Lotto tickets, draws, prize tiers and claims work on Cronos." },
      { property: "og:title", content: "How It Works — CRO Lotto" },
      { property: "og:description", content: "Stake 200 CRO, get 1 ticket. Match numbers to win — your stake is never at risk." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HowItWorks,
});

const STEPS = [
  ["Stake CRO with Our Validator", "Delegate your CRO to our validator, or lock it there in a 1, 2 or 4 year tier. Normal and locked stakes both count for tickets, and your CRO keeps earning staking rewards as usual."],
  ["Tickets Are Automatically Generated", "For every 200 CRO you have staked, you receive 1 lottery ticket. Tickets are refreshed each draw cycle based on your current stake."],
  ["Each Ticket Gets 6 Numbers", "Each ticket is assigned 6 numbers from 0 to 15. These numbers are generated fairly for each draw."],
  ["Match Numbers to Win", "When the draw happens, a 6-number winning ticket is drawn. Your ticket wins when its numbers match in order from the first one: 2 in a row for Bronze, up to all 6 for the Super Jackpot."],
] as const;

const FAQ = [
  ["Is my stake safe?", "Your stake is never at risk. CRO Lotto is a no-loss lottery. Your CRO remains delegated to the validator and continues earning staking rewards. The lottery prizes come from a separate prize pool."],
  ["How are winning numbers generated?", "Winning numbers are generated using a provably fair random number generation process on the blockchain. This ensures complete transparency and prevents any manipulation."],
  ["What happens if no one wins the jackpot?", "Any part of the pool that isn't won rolls over to the next draw, making it even bigger. This continues until someone wins."],
  ["Can I choose my own numbers?", "Numbers are automatically assigned to ensure fairness and randomness. This prevents any bias in number selection."],
  ["How long do I have to claim my prize?", "Winners have 30 days from the draw date to claim their prize. After this period, unclaimed prizes may be rolled into future draws."],
  ["Which validator should I stake with?", "Stake with our official CRO Lotto validator, CROnquerorsNode. Any CRO staked with this validator will automatically generate lottery tickets."],
  ["How many tickets can I have?", "There is no limit. For every 200 CRO staked, you receive 1 ticket. The more you stake, the more tickets you receive."],
] as const;

function HowItWorks() {
  return (
    <>
      <PageHeader title="How It Works" subtitle="Everything you need to know about CRO Lotto" />
      <div className="mx-auto max-w-4xl space-y-6 px-4 pb-16">
        <Panel>
          <h2 className="text-xl font-bold">What is CRO Lotto?</h2>
          <p className="mt-3 text-muted-foreground">CRO Lotto is a no-loss lottery built on the Cronos blockchain. Unlike traditional lotteries where you buy tickets with money you could lose, CRO Lotto lets you participate simply by staking your CRO with our validator.</p>
          <p className="mt-3 text-muted-foreground">Your stake is never at risk - you continue earning regular staking rewards while also having the chance to win lottery prizes.</p>
        </Panel>
        <Panel>
          <h2 className="text-xl font-bold">Getting Tickets</h2>
          <ol className="mt-5 space-y-5">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="bg-gold grid h-9 w-9 shrink-0 place-items-center rounded-full font-bold text-primary-foreground">{i + 1}</span>
                <div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel>
          <h2 className="text-xl font-bold">Prize Tiers</h2>
          <div className="mt-4 divide-y">
            {TIERS.map((t) => (
              <div key={t.match} className="py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-primary">{t.match}/6</span>
                  <span className="flex-1 px-4">{t.name}</span>
                  <span className="font-semibold">{t.share}</span>
                </div>
                <PrizeTierBar divisor={t.divisor} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel>
          <h2 className="text-xl font-bold">Draws & Claims</h2>
          <p className="mt-3 text-muted-foreground">Draws happen every Thursday at 9PM UTC. Winning numbers are generated with a provably fair on-chain process, verifiable on the Cronos blockchain.</p>
          <p className="mt-3 text-muted-foreground">Winners are detected automatically after each draw. You have 30 days from the draw date to claim your prize.</p>
        </Panel>
        <Panel>
          <h2 className="text-xl font-bold">Frequently Asked Questions</h2>
          <Accordion type="single" collapsible className="mt-2">
            {FAQ.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left">{q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Panel>
      </div>
    </>
  );
}
