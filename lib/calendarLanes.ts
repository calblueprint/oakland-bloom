export type TimedItem<T> = { start: number; end: number; record: T };
export type CalendarLane<T> = {
  start: number;
  end: number;
  items: T[];
  lane: number;
  lanes: number;
  compact: boolean;
};

export function calendarLanes<T>(
  items: TimedItem<T>[],
  width: number,
  gutter: number,
): CalendarLane<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
  const output: CalendarLane<T>[] = [];
  let index = 0;
  while (index < sorted.length) {
    const cluster = [sorted[index++]];
    let clusterEnd = cluster[0].end;
    while (index < sorted.length && sorted[index].start < clusterEnd) {
      const item = sorted[index++];
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.end);
    }
    const ends: number[] = [];
    const assigned = cluster.map(item => {
      let lane = ends.findIndex(end => end <= item.start);
      if (lane < 0) lane = ends.length;
      ends[lane] = item.end;
      return { ...item, lane };
    });
    if (ends.length > 1 && width / ends.length - gutter < 48) {
      const edges = [
        ...new Set(cluster.flatMap(item => [item.start, item.end])),
      ].sort((a, b) => a - b);
      for (let i = 1; i < edges.length; i++) {
        const start = edges[i - 1],
          end = edges[i];
        output.push({
          start,
          end,
          items: cluster
            .filter(item => item.start < end && item.end > start)
            .map(item => item.record),
          lane: 0,
          lanes: 1,
          compact: true,
        });
      }
    } else {
      output.push(
        ...assigned.map(item => ({
          ...item,
          items: [item.record],
          lanes: ends.length,
          compact: false,
        })),
      );
    }
  }
  return output;
}
