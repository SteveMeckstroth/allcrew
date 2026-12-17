Feature: Family timeline
  A parent with AllCrew Pro sees every child's practices, major events,
  and private sessions on one chronological timeline.
  More than one coach or leader can belong to the organization.
  A major event appears once for each linked child.
  Two commitments for the same child that overlap are flagged as a conflict.
  Two children busy at the same time are not a child conflict.
  The driver named on a private session stays visible.
  When one driver is assigned to overlapping private sessions, those sessions are flagged.

  Background:
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" is a coach/leader in "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"

  Scenario: The timeline lists every commitment in time order and shows the driver
    Given "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" schedules a practice for "Junior Jazz" on "2026-05-02" from "16:00" to "17:30" at "Studio A"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio B"
    And "Jordan Parent" books that session for "Riley" with driver "Jordan Parent"
    When "Jordan Parent" opens the family timeline
    Then the family timeline is:
      | child | title                              | kind            | date       | start | end   | driver        |
      | Sam   | Junior Jazz                        | practice        | 2026-05-02 | 16:00 | 17:30 |               |
      | Riley | Private session with Avery Coach   | private session | 2026-05-04 | 15:00 | 15:45 | Jordan Parent |
      | Riley | Spring Recital                     | event           | 2026-05-16 | 18:00 | 20:30 |               |
      | Sam   | Spring Recital                     | event           | 2026-05-16 | 18:00 | 20:30 |               |

  Scenario: Overlapping commitments for the same child are flagged
    Given "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" schedules a practice for "Junior Jazz" on "2026-05-04" from "16:00" to "17:30" at "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "17:00" to "17:45" in "Studio B"
    And "Jordan Parent" books that session for "Sam" with driver "Alex Driver"
    And "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    When "Jordan Parent" opens the family timeline
    Then the timeline flags a child conflict between "Sam" "Junior Jazz" and "Sam" "Private session with Blake Coach"
    And the timeline does not flag a child conflict on "Spring Recital" for "Sam"

  Scenario: Two children busy at the same time are not a child conflict
    Given "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    When "Jordan Parent" opens the family timeline
    Then the family timeline includes "Sam" and "Riley"
    And the timeline does not flag a child conflict on "Spring Recital" for "Sam"
    And the timeline does not flag a child conflict on "Spring Recital" for "Riley"

  Scenario: Overlapping drivers are flagged without treating the children as conflicting
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    And "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    And "Jordan Parent" books the "15:30" to "16:15" session in "Studio B" for "Riley" with driver "Jordan Parent"
    When "Jordan Parent" opens the family timeline
    Then the timeline shows driver "Jordan Parent" on both private sessions
    And both private sessions are flagged for an overlapping driver
    And neither private session is flagged as a child conflict
