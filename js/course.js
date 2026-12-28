// The one place that names the course. Every stored key starts with the course id, so several courses can live on one address.
export const COURSE={id:'circuits',name:'מעגלים ומערכות ליניאריות',weeks:13,tutorials:10};
export const key=s=>`course.${COURSE.id}.${s}`;
/** Files carry their kind and the course id; a file of another course is refused. */
export const PACK='question-pack',PROGRESS='course-progress',DB=key('pack');
