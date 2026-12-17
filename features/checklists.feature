Feature: Gear, costume, uniform, and packing checklists
  Leaders attach a gear, costume, uniform, or packing checklist to a major event
  or a sub-group. Each child has their own copy of the list. A parent marks items
  done or not done, and AllCrew reports how many items that child has completed.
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
