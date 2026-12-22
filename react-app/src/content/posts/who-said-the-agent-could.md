In an October essay, [Your agents need a system of record](https://markmhendrickson.com/posts/your-agents-need-a-system-of-record/), I used a made-up invoice as the example. One document said payment was due on October 22nd, a later email said October 29th, and the system of record settled which date was current.

Now suppose an agent reads that date and is ready to pay. It knows when the money is due, but someone still has to decide that this agent may move money, how much it may move, and to whom. Who decided that, and where is it written down?

In most agent setups the answer is a line in a prompt, such as "Ask before paying anything large." That line describes what should happen, but it does not stop the payment if the agent ignores it, and the next session may never read it.

Dario Amodei, the CEO of Anthropic, told [60 Minutes](https://www.cbsnews.com/news/anthropic-ceo-dario-amodei-on-promises-and-perils-of-ai-60-minutes-transcript/) on December 13th that with these systems "there's no one specific bug" to find and fix. I take that as a reason to keep the limits on an agent somewhere other than in its own instructions.

I build [Ateles](https://github.com/markmhendrickson/ateles), the operating system for agentic organizations, to keep those limits outside the prompt. [Neotoma](https://neotoma.io/) keeps the record, and Ateles is built to act on it within the authority you give it.

## Work is kept as a record

In Ateles, each piece of work is a task stored in Neotoma. The task says what needs doing, who it is assigned to, and what kind of action it involves. The agents' job descriptions are records too, and so are the standing rules they follow. When I correct an agent, I can save the correction as a rule that later sessions load when they start, so it does not stay behind in one chat.

Neotoma is the system of record for all of this, which means I treat it as the authoritative place for the information it holds. For the invoice, it settles which due date is current.

This matters because agents get interrupted. A session ends, a provider runs out of capacity, or a machine restarts, and any work that existed only in the conversation goes with it. When the work is a record, another session can pick it up.

A task does not have to stand alone. It can sit under a plan, and the plan under a project, a strategy, and a mission, so that a person or an agent can trace why the work exists.

![Five cards, one above the other, joined by arrows that run up from a task to its plan, project, strategy, and mission.](/images/posts/who-said-the-agent-could-paper/who-said-the-agent-could-planning-levels.svg "paper|Where a task sits|In this made-up example, each level gives the reason for the one below it.")

## Permission is written down too

An agent in Ateles can hold a grant, which is a written record of what it may do. When a grant is checked, the action is refused if there is no grant or if the record cannot be read. The design is to check grants before every action, but today that happens in only some places.

What already runs is a test on each piece of work before it is handed to an agent. The test looks mainly at what kind of action the work involves, along with a confidence score that is still rough. Work of a high-stakes type stops there, and the rest can go ahead.

When work stops, the system writes down what is about to happen, and the task waits until I approve it or turn it down. No amount of waiting counts as approval.

Two kinds of work never run on their own. The first is work marked as mine, such as anything I have to consent to or cannot take back. The second is work with an action type the system does not recognize, which it treats as the most dangerous kind. It cannot tell how risky that work is, and if it let the work through, the actions nobody had planned for would get the least checking.

![A task arrives and is checked for the kind of action it involves. Most kinds can run. High-stakes work, work marked as mine, and unrecognized work stops and waits for me; it runs if I approve and does not run if I turn it down.](/images/posts/who-said-the-agent-could-paper/who-said-the-agent-could-stop-or-go.svg "paper|What happens before work runs|Stopped work waits for my decision, and waiting never becomes approval.")

## I change the limits one decision at a time

What the agents may do without asking me changes over time. On September 11th I let them restart their own services. On September 25th I let them deploy hosted instances, though I can still veto any single deploy and I still approve releases. Each permission covers one specific thing, has a date on it, and can be withdrawn.

I have taken work back as well. Also on September 25th, I took software work away from my own automated pipeline. It was requesting reviews from providers that had no capacity left, so those reviews never happened. The step that read the reviewers' verdicts could not read its own approvals, and alerts meant for me were dropped. No agent had made a bad decision. The pipeline could fail without telling anyone, and I cannot leave a system like that to run unwatched.

I now ask one thing of every rule in Ateles: what fails when the rule is broken? If the answer is nothing, then I have only written down what I would like to happen. Parts of Ateles do not pass that test yet.

![On the upper rail two cards have moved along with no gate in the way; on the lower rail a card is held at a closed gate.](/images/posts/who-said-the-agent-could-paper/who-said-the-agent-could-4.webp "paper|Granted and taken back|I can grant authority for one kind of work and take another kind back.")

## An agent that acts has to leave a record

Alex Immerman and Santiago Rodriguez at Andreessen Horowitz argue that software is moving "from a system of record to a system of action," and that the workflow knowledge built into an application becomes more valuable as it does ([Good news: AI will eat application software](https://a16z.com/good-news-ai-will-eat-application-software/), March 2nd, 2026). I think they are right about the direction, because an agent that can only answer questions still leaves you to do the work.

Their article is about who captures the value of that change. It does not take up what makes it safe to let an agent act, and I think that has to be answered before anyone should.

My answer has two parts. The first is a limit. An agent should act under a grant, and work above a risk threshold should stop so that a person can decide.

The second part is easier to skip. What the agent did, and on whose authority, has to go back into the same record that the next agent and the person in charge read from. For the invoice, that record would show the payment and who allowed it, next to the due date.

![Six cards joined by arrows. A paying agent takes the payee and the amount from the record. A second agent checks them against the invoice and the payee's details. I approve or turn them down. The paying agent pays exactly what I approved. The second agent confirms with the bank that the payment went through. The record shows what was paid, who checked it, and who allowed it. If the check fails or I say no, the payment goes back to the first step.](/images/posts/who-said-the-agent-could-paper/who-said-the-agent-could-payment.svg "paper|How a payment should run|The design for a payment that needs my approval, using the made-up invoice. My payments do not run through all of these steps yet.")

Without that record, the next run starts from what someone remembers, and you may learn that an agent acted wrongly only when the consequences reach you.

## What works today, and what does not

Ateles is open source under the MIT license. It runs my own work, and I am its only operator. You can read it and fork it, but it is not a package you install. To run it you would read Python, set up your own identities and secrets, and adapt the background services. No one else runs it independently yet.

Today, work, job descriptions, and standing rules are all kept as records. The dispatcher, which is the part of Ateles that hands work to agents, puts that work through the stop-and-ask test, and whatever it stops needs my approval.

Five things are not ready yet:

- **Grants.** The design is to check them before every action, and that is not in place yet.
- **Coverage.** The stop-and-ask test applies to work the dispatcher hands out. It does not apply to work I run from my own sessions.
- **The record.** Not every write is signed by the agent that made it, and the record does not yet say which facts an agent read.
- **Software work.** My automated pipeline has not earned all of it back, so I still drive review and merging from my own sessions.
- **More than one person.** Ateles has one operator. Teams, shared ownership, and approval rules across several people are designed but not built.

Until grants are checked before every action, do not rely on Ateles as a security boundary.

## Where this is going

Of the five things that are not ready yet, the first four concern the Ateles I run for myself today. The fifth is support for more than one person, and that is where the design goes next. I am designing Ateles for organizations where several people each run their own area. More of that design is written down than is built, and three parts of it bear most on the question in the title.

The first is that every task goes through a written workflow. The workflow lists the steps, says who is responsible for each one, and sets what has to be true before a step can close. That applies to a blog post as much as to a payment, and to small or urgent work too, because the design has no way to run a task outside a workflow. Each step also leaves a record of what it produced and what it read.

The second is that nobody signs off on their own work. The agent that builds a change cannot be the one that reviews it, just as the agent that makes a payment cannot be the one that checks it. When an action waits for a person's approval, whoever asked for the approval cannot also give it. The only exception is the person who owns the system, and when they approve their own request, the record says so.

![Five steps joined by arrows. Specify, by a product lead: the goal, and how to tell it is met, are written on the task. Design, by designers: the plan fits the goal and the rest of the system. Build, by a builder: the change is written, and its automatic checks pass. Review, by a reviewer and a tester: someone other than the builder has read it and checked its tests. Merge, by a maintainer: the change is in the main code, and that has been confirmed. Every step leaves a record of what it produced and read.](/images/posts/who-said-the-agent-could-paper/who-said-the-agent-could-software.svg "paper|How a software change should move|A simplified version of the design for software work, which is only partly enforced today.")

The third is that authority narrows each time it is passed on, from a person to an agent and from that agent to another, so nobody further along holds more than the person who delegated it. Each handover has a scope and an end date, and the record shows the whole chain. Agents could also propose work of their own, within limits someone has set.

I am taking this in stages. The first is what I have described in this essay, for one person. It is only partly enforced so far, and finishing it includes the first four of those five things. Next come several people who each own an area, and then delegation and approval between them. I have not built those later stages yet. The [README](https://github.com/markmhendrickson/ateles#vision-and-execution-status) sets out the stages, and the [foundation documents](https://github.com/markmhendrickson/ateles/tree/main/docs/foundation) hold the design itself.

I am also building Ateles and Neotoma to serve businesses that would rather not install and run these systems themselves. [Constara](https://constara.ai/en/), which I launched in November, sets up and runs agents on both as a managed service, for clinics, fitness clubs, online retailers, agencies, and other teams with recurring work. I am offering it before the rest of this design is built. A pilot covers one recurring job, and a named person at the business approves every message before it goes out.

For venture-backed companies and larger enterprises, I work with [Bottega8](https://bottega8.com/), which builds AI products and agent systems that run in the client's own environment and that the client owns. It works with companies in healthcare, financial technology, and other regulated fields. Bottega8 already uses Neotoma for its own back-office work. My colleague there, Manju Abraham, has started [a series on AI and organizations](https://manjuab.substack.com/p/rethinking-organizational-design) that asks how responsibilities and decision authority should change as agents take on more of the work.

## If you set up agents for other people

If you set up agents for clients, they will ask you the question in the title, probably the first time an agent does something they did not expect. It will be easier to answer if you can show them a record of who allowed it.

I am looking for people who build agent systems for others and want to work this through against real workflows. The code and the design are at [github.com/markmhendrickson/ateles](https://github.com/markmhendrickson/ateles). Neotoma, the record underneath, is at [neotoma.io](https://neotoma.io/). Write to me about one workflow where you would not let an agent act yet, and tell me what would have to be true before you did.