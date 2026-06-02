import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";

const COLLECTION = "events";

function mapEvent(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    category: doc.category,
    date: doc.date,
    time: doc.time,
    location: doc.location,
    description: doc.description,
    spots: doc.spots,
    image: doc.image,
  };
}

export async function getEvents() {
  const db = await getDb();
  const docs = await db.collection(COLLECTION).find({}).toArray();
  return docs.map(mapEvent);
}

export async function getEventById(id) {
  if (!id || !ObjectId.isValid(id)) {
    return null;
  }

  const db = await getDb();
  const doc = await db.collection(COLLECTION).findOne({
    _id: new ObjectId(id),
  });

  if (!doc) {
    return null;
  }

  return mapEvent(doc);
}
