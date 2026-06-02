import PageShell from "@/components/layout/PageShell";
import Hero from "@/components/home/Hero";
import EventGrid from "@/components/home/EventGrid";
// import DbConnectionError from "@/components/home/DbConnectionError";
import { getEvents } from "@/lib/events";

export default async function HomePage() {
  // try {
  const events = await getEvents();
  return (
    <PageShell>
      <Hero />
      <EventGrid events={events} />
    </PageShell>
  );
  // } 
  // catch (error) {
  //   console.error("HomePage MongoDB error:", error);
  //   return <DbConnectionError message={error?.userMessage} />;
  // }
}

//get events from events folder in lib ->events;
//from here events is passed as a array of objects to eventsGrid where it is used
