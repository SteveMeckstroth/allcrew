Feature: Major events and sub-group schedules
  Coaches and leaders put major events on the organization schedule:
  performances, competitions, tournaments, campouts, and council events.
  They also run sub-groups such as routines, patrols, and other small groups.
  A sub-group has assigned participants, a position for each participant,
  and a practice schedule that stays independent of major events.
  Participants are children on the organization's roster.
  Leaders and members list their own events and sub-groups.
  Those lists are how the apps find each record.

  Scenario Outline: A leader schedules a major event
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    When "Avery Coach" schedules a "<kind>" named "<name>" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    Then the group schedule for "Northstar Dance" includes the "<kind>" "<name>" on "2026-05-16" from "18:00" to "20:30"

    Examples:
      | kind          | name            |
      | Performance   | Spring Recital  |
      | Competition   | Regional Finals |
      | Tournament    | City Cup        |
      | Campout       | Spring Camporee |
      | Council Event | Council Powwow  |

  Scenario: A routine has positions and its own practice schedule
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    When "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" assigns "Riley" to "Junior Jazz" as "Stage Left"
    And "Avery Coach" schedules a practice for "Junior Jazz" on "2026-05-02" from "16:00" to "17:30" at "Studio A"
    Then "Junior Jazz" includes "Sam" as "Center"
    And "Junior Jazz" includes "Riley" as "Stage Left"
    And the group schedule for "Northstar Dance" includes a practice for "Junior Jazz" on "2026-05-02" from "16:00" to "17:30" at "Studio A"
    And the group schedule for "Northstar Dance" does not list the practice for "Junior Jazz" as a major event

  Scenario: A patrol keeps its own roster and practice
    Given "Blake Leader" leads the "Scout Troop" organization "Troop 42"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Troop 42" with children "Sam" and "Riley"
    When "Blake Leader" creates a "Patrol" named "Fox Patrol" in "Troop 42"
    And "Blake Leader" assigns "Sam" to "Fox Patrol" as "Patrol Leader"
    And "Blake Leader" assigns "Riley" to "Fox Patrol" as "Scribe"
    And "Blake Leader" schedules a practice for "Fox Patrol" on "2026-05-03" from "19:00" to "20:00" at "Scout Hall"
    Then "Fox Patrol" includes "Sam" as "Patrol Leader"
    And "Fox Patrol" includes "Riley" as "Scribe"
    And the group schedule for "Troop 42" includes a practice for "Fox Patrol" on "2026-05-03" from "19:00" to "20:00" at "Scout Hall"

  Scenario: A club sub-group has a position and a practice
    Given "Avery Coach" leads the "Club" organization "Robotics Club"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Robotics Club" with children "Sam" and "Riley"
    When "Avery Coach" creates a "Sub-Group" named "Build Team" in "Robotics Club"
    And "Avery Coach" assigns "Sam" to "Build Team" as "Driver"
    And "Avery Coach" schedules a practice for "Build Team" on "2026-05-06" from "18:00" to "19:30" at "Lab"
    Then "Build Team" includes "Sam" as "Driver"
    And the group schedule for "Robotics Club" includes a practice for "Build Team" on "2026-05-06" from "18:00" to "19:30" at "Lab"

  Scenario: A leader assigns a roster child before a parent joins
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Northstar Dance"
    When "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    Then "Junior Jazz" includes "Sam" as "Center"

  Scenario: Members list their own events and sub-groups
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" is a Free parent in "Northstar Dance" with child "Sam"
    When "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    When "Avery Coach" lists events for "Northstar Dance"
    Then their events for "Northstar Dance" include the "Performance" "Spring Recital"
    When "Jordan Parent" lists events for "Northstar Dance"
    Then their events for "Northstar Dance" include the "Performance" "Spring Recital"
    When "Avery Coach" lists sub-groups for "Northstar Dance"
    Then their sub-groups for "Northstar Dance" include "Junior Jazz"
    When "Jordan Parent" lists sub-groups for "Northstar Dance"
    Then their sub-groups for "Northstar Dance" include "Junior Jazz"
