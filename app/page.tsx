import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand to-brand-dark px-8 py-12 text-white shadow-lg">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Borrow campus equipment</h1>
        <p className="mt-3 max-w-2xl text-white/85">
          Projectors, microphones, laptop carts and more from the Equipment Depot. Submit a request online, get a tracking
          code, and check its status any time - no account and no emailing back and forth.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/request" className="btn bg-white text-brand hover:bg-white/90">
            Request equipment
          </Link>
          <Link href="/equipment" className="btn border border-white/50 text-white hover:bg-white/10">
            Browse available equipment
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["1. Request", "Fill in the online form with the item, dates and purpose. You get a tracking code instantly."],
          ["2. Review", "The Equipment Coordinator reviews availability and approves or denies your request."],
          ["3. Pick up", "Collect your item from the Equipment Depot on your start date. Bring your tracking code."],
          ["4. Return", "Bring it back to the Depot by the return date. Staff record the return right away."],
        ].map(([title, text]) => (
          <div key={title} className="card">
            <h2 className="font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold text-slate-900">Already submitted a request?</h2>
          <p className="mt-1 text-sm text-slate-600">Look it up with your tracking code (it looks like EQ-7K3F9X).</p>
          <Link href="/status" className="btn-secondary mt-4">
            Check request status
          </Link>
        </div>
        <div className="card">
          <h2 className="font-semibold text-slate-900">Staff</h2>
          <p className="mt-1 text-sm text-slate-600">
            Equipment Coordinators review requests; Depot Staff record pickups and returns. Both require a login.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/coordinator" className="btn-secondary">
              Coordinator dashboard
            </Link>
            <Link href="/depot" className="btn-secondary">
              Depot desk
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
