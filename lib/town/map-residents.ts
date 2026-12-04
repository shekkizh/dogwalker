import type { Order, Town } from './simulation.ts';
import type { CommonsChoice, getCommons } from './commons.ts';
import { getResidentRequest } from './resident-requests.ts';

type Contact = {
  resident: string;
  site: ReturnType<typeof getResidentRequest>['site'];
  topic: string;
  order?: Order;
  visit?: CommonsChoice;
};

export function mapResidents(
  town: Town,
  district: number,
  commons: ReturnType<typeof getCommons>,
  deliverySlot?: number,
) {
  const visitors: Contact[] = town.orders.map((order) => ({
    resident: order.resident,
    site: getResidentRequest(order).site,
    topic: order.title,
    order,
  }));
  if (district === 0) return visitors;
  const { chapter, place } = commons;
  const venue = place && chapter.venues[place.kind];
  const locals: Contact[] = venue
    ? venue.choices.map((visit, index) => ({
        resident: visit.resident,
        site: visit.target,
        topic: place.memories[index] ? venue.name : visit.label,
        visit: index === 0 ? 0 : 1,
      }))
    : [{ resident: chapter.host, site: 'gathering', topic: chapter.occasion }];
  const travelers = visitors.filter(
    (person) => !locals.some((local) => local.resident === person.resident),
  );
  if (travelers.length)
    locals.push(travelers[(district - 1) % travelers.length]);
  const recipient = visitors.find(
    (person) => person.order?.slot === deliverySlot,
  );
  if (recipient && !locals.includes(recipient)) {
    return [
      ...locals.filter((person) => person.resident !== recipient.resident),
      recipient,
    ];
  }
  return locals;
}
