Feature: Conflict-free private sessions
  A coach posts an open 1-on-1 slot in a room or other space.
  More than one coach or leader can post sessions in the same organization.
  A parent with AllCrew Pro books that slot for one child and names the driver.
  Posting a slot holds the coach and the room for that time.
  AllCrew refuses a second private session that would double-book the coach,
  the room, or the child. Touching end and start times do not overlap.
  An overlapping driver assignment is saved and flagged.

  Background:
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" is a coach/leader in "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"

  Scenario: A parent books an open slot for a child and names the driver
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    When "Jordan Parent" books that session for "Sam" with driver "Jordan Parent"
    Then the session is booked for "Sam"
    And the driver for that session is "Jordan Parent"
    And the session is held in "Studio A" with "Avery Coach"

  Scenario: A coach cannot hold two overlapping sessions
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    When "Avery Coach" attempts to post an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    Then the action is refused because "the coach is already booked"

  Scenario: A room cannot hold two overlapping sessions
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    When "Blake Coach" attempts to post an open private session for "Northstar Dance" on "2026-05-04" from "15:15" to "16:00" in "Studio A"
    Then the action is refused because "the room is already booked"

  Scenario: A child cannot attend two overlapping private sessions
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    And "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    When "Jordan Parent" attempts to book the "15:30" to "16:15" session in "Studio B" for "Sam" with driver "Alex Driver"
    Then the action is refused because "the child is already booked"

  Scenario: Back-to-back sessions do not conflict
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    When "Avery Coach" posts an open private session for "Northstar Dance" on "2026-05-04" from "15:45" to "16:30" in "Studio A"
    Then "Avery Coach" has 2 private sessions in "Northstar Dance"

  Scenario: An open slot can only be booked once
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Jordan Parent" books that session for "Sam" with driver "Jordan Parent"
    When "Jordan Parent" attempts to book that session for "Riley" with driver "Alex Driver"
    Then the action is refused because "the slot is no longer open"
    And the session is booked for "Sam"

  Scenario: Overlapping driver assignments are flagged and still kept
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    When "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    And "Jordan Parent" books the "15:30" to "16:15" session in "Studio B" for "Riley" with driver "Jordan Parent"
    Then both bookings are kept
    And both bookings are flagged for an overlapping driver

  Scenario: Different drivers at the same time are not flagged
    Given "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio B"
    When "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    And "Jordan Parent" books the "15:00" to "15:45" session in "Studio B" for "Riley" with driver "Alex Driver"
    Then neither booking is flagged for an overlapping driver
