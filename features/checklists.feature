Feature: Gear, costume, uniform, and packing checklists
  Leaders attach a gear, costume, uniform, or packing checklist to a major event
  or a sub-group. Coaches and linked parents or guardians see that checklist
  on the event or sub-group. The event or sub-group is how they find it.
  Each child on the roster has their own completion. Coaches and linked adults
  can see which children are finished and which items are still open.
  When a parent or guardian checks an item off, the coach view shows that child's
  new status on the same checklist.
  Completion for the one child on the Free tier does not require AllCrew Pro.

  Scenario: Each child has their own packing progress
    Given "Avery Coach" leads the "Scout Troop" organization "Troop 42"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Troop 42" with children "Sam" and "Riley"
    And "Avery Coach" schedules a "Campout" named "Spring Camporee" for "Troop 42" on "2026-05-16" from "09:00" to "15:00" at "Camp Twin Lakes"
    When "Avery Coach" adds a "Packing" checklist "Camporee packing" to event "Spring Camporee" with items:
      | Sleeping bag |
      | Mess kit     |
      | Rain jacket  |
    And "Jordan Parent" marks "Sleeping bag" done for "Sam" on checklist "Camporee packing"
    And "Jordan Parent" marks "Mess kit" done for "Sam" on checklist "Camporee packing"
    Then "Sam" has completed 2 of 3 items on checklist "Camporee packing"
    And "Rain jacket" is still open for "Sam" on checklist "Camporee packing"
    And "Riley" has completed 0 of 3 items on checklist "Camporee packing"

  Scenario: A routine carries a costume checklist
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" is a Free parent in "Northstar Dance" with child "Sam"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    When "Avery Coach" adds a "Costume" checklist "Recital costumes" to routine "Junior Jazz" with items:
      | Jacket |
      | Hat    |
    Then checklist "Recital costumes" is a "Costume" checklist for routine "Junior Jazz"
    And "Sam" has completed 0 of 2 items on checklist "Recital costumes"

  Scenario: Gear and uniform lists stay on the right owner
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    And "Avery Coach" creates a "Sub-Group" named "Goalkeepers" in "Riverside Soccer"
    When "Avery Coach" adds a "Uniform" checklist "Game-day uniform" to event "City Cup" with items:
      | Jersey |
      | Shorts |
    And "Avery Coach" adds a "Gear" checklist "Practice gear" to sub-group "Goalkeepers" with items:
      | Gloves       |
      | Water bottle |
    Then checklist "Game-day uniform" is a "Uniform" checklist for event "City Cup"
    And checklist "Practice gear" is a "Gear" checklist for sub-group "Goalkeepers"

  Scenario: Clearing an item lowers the completion count
    Given "Avery Coach" leads the "Club" organization "Robotics Club"
    And "Jordan Parent" is a Free parent in "Robotics Club" with child "Sam"
    And "Avery Coach" schedules a "Competition" named "Qualifier" for "Robotics Club" on "2026-04-20" from "10:00" to "14:00" at "Lab"
    When "Avery Coach" adds a "Gear" checklist "Pit gear" to event "Qualifier" with items:
      | Laptop |
    And "Jordan Parent" marks "Laptop" done for "Sam" on checklist "Pit gear"
    Then "Sam" has completed 1 of 1 items on checklist "Pit gear"
    When "Jordan Parent" marks "Laptop" not done for "Sam" on checklist "Pit gear"
    Then "Sam" has completed 0 of 1 items on checklist "Pit gear"
    And "Laptop" is still open for "Sam" on checklist "Pit gear"

  Scenario: An event checklist and a sub-group checklist show up for the coach and the parent
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    And "Avery Coach" creates a "Sub-Group" named "Goalkeepers" in "Riverside Soccer"
    And "Avery Coach" assigns "Sam" to "Goalkeepers" as "Goalkeeper"
    When "Avery Coach" adds a "Uniform" checklist "Game-day uniform" to event "City Cup" with items:
      | Jersey |
      | Shorts |
    And "Avery Coach" adds a "Gear" checklist "Practice gear" to sub-group "Goalkeepers" with items:
      | Gloves |
    When "Avery Coach" lists checklists for event "City Cup"
    Then their checklists for event "City Cup" include "Game-day uniform"
    When "Jordan Parent" lists checklists for event "City Cup"
    Then their checklists for event "City Cup" include "Game-day uniform"
    When "Avery Coach" lists checklists for sub-group "Goalkeepers"
    Then their checklists for sub-group "Goalkeepers" include "Practice gear"
    When "Jordan Parent" lists checklists for sub-group "Goalkeepers"
    Then their checklists for sub-group "Goalkeepers" include "Practice gear"

  Scenario: A coach sees open items for a roster child before a parent joins
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" adds the child "Sam" born on "2016-04-02" to the roster of "Riverside Soccer"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    When "Avery Coach" adds a "Uniform" checklist "Game-day uniform" to event "City Cup" with items:
      | Jersey |
      | Shorts |
    Then "Avery Coach" sees "Sam" has completed 0 of 2 items on checklist "Game-day uniform"
    And "Avery Coach" sees "Jersey" is still open for "Sam" on checklist "Game-day uniform"
    And "Avery Coach" sees "Shorts" is still open for "Sam" on checklist "Game-day uniform"

  Scenario: Coaches and parents see each child's status as soon as a parent checks an item
    Given "Avery Coach" leads the "Scout Troop" organization "Troop 42"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Troop 42" with children "Sam" and "Riley"
    And "Avery Coach" schedules a "Campout" named "Spring Camporee" for "Troop 42" on "2026-05-16" from "09:00" to "15:00" at "Camp Twin Lakes"
    And "Avery Coach" adds a "Packing" checklist "Camporee packing" to event "Spring Camporee" with items:
      | Sleeping bag |
      | Mess kit     |
      | Rain jacket  |
    When "Jordan Parent" marks "Sleeping bag" done for "Sam" on checklist "Camporee packing"
    And "Jordan Parent" marks "Mess kit" done for "Sam" on checklist "Camporee packing"
    Then "Avery Coach" sees "Sam" has completed 2 of 3 items on checklist "Camporee packing"
    And "Avery Coach" sees "Rain jacket" is still open for "Sam" on checklist "Camporee packing"
    And "Avery Coach" sees "Riley" has completed 0 of 3 items on checklist "Camporee packing"
    And "Jordan Parent" sees "Sam" has completed 2 of 3 items on checklist "Camporee packing"
    And "Jordan Parent" sees "Riley" has completed 0 of 3 items on checklist "Camporee packing"
    When "Jordan Parent" marks "Rain jacket" done for "Sam" on checklist "Camporee packing"
    Then "Avery Coach" sees "Sam" has completed 3 of 3 items on checklist "Camporee packing"
    And "Jordan Parent" sees "Sam" has completed 3 of 3 items on checklist "Camporee packing"

  Scenario: Another linked adult can check off items for the same child
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Morgan Parent" is linked to "Sam" in "Riverside Soccer"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    And "Avery Coach" adds a "Uniform" checklist "Game-day uniform" to event "City Cup" with items:
      | Jersey |
      | Shorts |
    When "Morgan Parent" marks "Jersey" done for "Sam" on checklist "Game-day uniform"
    Then "Sam" has completed 1 of 2 items on checklist "Game-day uniform"
    And "Shorts" is still open for "Sam" on checklist "Game-day uniform"
    And "Avery Coach" sees "Sam" has completed 1 of 2 items on checklist "Game-day uniform"
    And "Jordan Parent" sees "Sam" has completed 1 of 2 items on checklist "Game-day uniform"
