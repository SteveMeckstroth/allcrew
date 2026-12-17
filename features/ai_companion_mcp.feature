Feature: AI companion MCP access
  Grok's connector marketplace, Claude Connectors, and ChatGPT Connectors all
  use one Streamable HTTP MCP server at https://mcp.allcrewapp.com/mcp.
  OAuth 2.1 discovery, dynamic client registration, and PKCE are the same for
  every product, so none of them needs a custom adapter.
  The tool catalog says which tools only read data and which ones book a
  session or mark a checklist item packed. Those writes are not destructive.
  Marking an item packed can be repeated safely. Booking a session cannot.
  The companion acts as the signed-in AllCrew user. It can read and update only
  that user's own family, children, and linked organizations.
  A missing, unknown, expired, or revoked access token is rejected with HTTP 401
  and the OAuth protected-resource challenge.
  AI companion tools are an AllCrew Pro perk for parents. A free parent gets a
  clear upgrade-required error. Coaches and leaders get free read and schedule
  access for their own organizations.
  Booking a 1-on-1 session or marking a checklist item packed through MCP uses
  the same coach, room, and child conflict rules as the mobile app. Touching
  end and start times do not overlap. An overlapping driver assignment is kept
  and flagged. Gear, costume, uniform, and packing checklists are all read and
  updated the same way, including items that are still unpacked.

  Scenario: The companion server is the OAuth 2.1 resource at mcp.allcrewapp.com
    Then the AI companion MCP server is "https://mcp.allcrewapp.com"
    And AI companions authenticate with "OAuth 2.1"

  Scenario: One Streamable HTTP endpoint publishes OAuth discovery for every marketplace
    When a companion reads the OAuth protected resource metadata
    Then the protected resource is "https://mcp.allcrewapp.com/mcp"
    And the authorization server is "https://mcp.allcrewapp.com"
    When a companion reads the OAuth authorization server metadata
    Then the authorization server advertises the "authorization_code" grant
    And the authorization server advertises the "refresh_token" grant
    And PKCE method "S256" is advertised
    And dynamic client registration is advertised
    And public clients authenticate at the token endpoint with "none"
    When a companion opens the MCP endpoint
    Then the MCP protocol version is "2025-06-18"
    When a companion posts to the MCP endpoint without asking for Streamable HTTP
    Then the MCP call is rejected with status 406

  Scenario Outline: Grok, Claude, and ChatGPT register and connect with PKCE
    Given "Jordan Parent" has AllCrew Pro
    When the "<companion>" marketplace client registers with redirect "<redirect>"
    And the "<companion>" client connects "Jordan Parent" with PKCE
    Then the "<companion>" companion acts as "Jordan Parent"

    Examples:
      | companion | redirect                                         |
      | Grok      | https://clients.example/grok/callback           |
      | Claude    | https://clients.example/claude/callback         |
      | ChatGPT   | https://clients.example/chatgpt/callback        |

  Scenario: Authorization without PKCE is refused, and a bad verifier does not match
    Given "Jordan Parent" has AllCrew Pro
    When the "Grok" marketplace client registers with redirect "https://clients.example/grok/callback"
    And the "Grok" client attempts to authorize "Jordan Parent" without PKCE
    Then the action is refused because "PKCE is required"
    When the "Grok" client requests authorization for "Jordan Parent" using PKCE
    And the "Grok" client attempts to exchange the authorization code with the wrong PKCE verifier
    Then the action is refused because "the PKCE verifier does not match"

  Scenario: A used authorization code cannot be exchanged again, and refresh retires the old token
    Given "Jordan Parent" has AllCrew Pro
    When the "Claude" marketplace client registers with redirect "https://clients.example/claude/callback"
    And the "Claude" client connects "Jordan Parent" with PKCE
    And the "Claude" client attempts to exchange the same authorization code again
    Then the action is refused because "the authorization code is no longer valid"
    When the "Claude" client refreshes its access token
    Then the "Claude" companion acts as "Jordan Parent"
    When the previous MCP access token calls "open_private_sessions" on the MCP endpoint
    Then the MCP call is rejected with status 401
    And the MCP challenge points at the OAuth protected resource metadata

  Scenario: The tool catalog separates reads from bookings and packing
    Given "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" connects the "Claude" AI companion
    When the "Claude" companion for "Jordan Parent" lists MCP tools
    Then "family_timeline" is a read-only MCP tool
    And "schedule_conflicts" is a read-only MCP tool
    And "child_checklist" is a read-only MCP tool
    And "open_private_sessions" is a read-only MCP tool
    And "organization_schedule" is a read-only MCP tool
    And "book_private_session" is a mutating MCP tool
    And "book_private_session" is not a destructive MCP tool
    And "book_private_session" is not an idempotent MCP tool
    And "mark_checklist_item_packed" is a mutating MCP tool
    And "mark_checklist_item_packed" is not a destructive MCP tool
    And "mark_checklist_item_packed" is an idempotent MCP tool
    And every MCP tool has a plain-language description
    When the "Claude" companion for "Jordan Parent" calls "open_private_sessions" on the MCP endpoint
    Then the MCP tool result is an empty list of open private sessions

  Scenario Outline: Claude, ChatGPT, and Grok connect as the signed-in user
    Given "Jordan Parent" has AllCrew Pro
    When "Jordan Parent" connects the "<companion>" AI companion
    Then the "<companion>" companion acts as "Jordan Parent"

    Examples:
      | companion |
      | Claude    |
      | ChatGPT   |
      | Grok      |

  Scenario: An unsupported companion cannot connect
    Given "Jordan Parent" has AllCrew Pro
    When "Jordan Parent" attempts to connect the "Other Bot" AI companion
    Then the action is refused because "that AI companion is not supported"

  Scenario: A companion call without a valid token is rejected
    When an AI companion calls "open_private_sessions" on the MCP endpoint without a token
    Then the MCP call is rejected with status 401
    And the MCP challenge points at the OAuth protected resource metadata
    When an AI companion calls "open_private_sessions" on the MCP endpoint with token "not-a-real-token"
    Then the MCP call is rejected with status 401
    And the MCP challenge points at the OAuth protected resource metadata

  Scenario: A revoked companion token is rejected
    Given "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" connects the "Grok" AI companion
    When "Jordan Parent" revokes the "Grok" AI companion
    And the "Grok" companion for "Jordan Parent" calls "open_private_sessions" on the MCP endpoint
    Then the MCP call is rejected with status 401
    And the MCP challenge points at the OAuth protected resource metadata

  Scenario: An expired companion token is rejected
    Given "Jordan Parent" has AllCrew Pro
    And the current time is "2026-05-01T12:00:00"
    And "Jordan Parent" connects the "ChatGPT" AI companion
    When the current time is "2026-05-01T13:00:00"
    And the "ChatGPT" companion for "Jordan Parent" calls "open_private_sessions" on the MCP endpoint
    Then the MCP call is rejected with status 401
    And the MCP challenge points at the OAuth protected resource metadata

  Scenario: A companion cannot read another family's data
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Riverside Soccer" with child "Sam"
    And "Morgan Parent" has AllCrew Pro
    And "Morgan Parent" is a parent member of "Riverside Soccer" with child "Riley"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    And "Avery Coach" adds a "Packing" checklist "Cup packing" to event "City Cup" with items:
      | Jersey |
      | Cleats |
    And "Morgan Parent" connects the "Claude" AI companion
    When the "Claude" companion for "Morgan Parent" attempts to read checklist "Cup packing" for "Sam"
    Then the action is refused because "that belongs to another family"
    When the "Claude" companion for "Morgan Parent" attempts to mark "Jersey" packed for "Sam" on checklist "Cup packing"
    Then the action is refused because "that belongs to another family"
    When the "Claude" companion for "Morgan Parent" reads the family timeline from "2026-06-01" to "2026-06-01"
    Then the companion timeline does not include "Sam"
    And the companion timeline includes "Riley"

  Scenario: A free parent is asked to upgrade before any companion tool runs
    Given "Avery Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Jordan Parent" is a Free parent in "Riverside Soccer" with child "Sam"
    And "Avery Coach" schedules a "Tournament" named "City Cup" for "Riverside Soccer" on "2026-06-01" from "09:00" to "12:00" at "Field 1"
    And "Avery Coach" adds a "Gear" checklist "Match kit" to event "City Cup" with items:
      | Ball |
      | Shin guards |
    And "Jordan Parent" connects the "ChatGPT" AI companion
    When the "ChatGPT" companion for "Jordan Parent" attempts to read the family timeline from "2026-06-01" to "2026-06-01"
    Then the action is refused because "the AI companion requires AllCrew Pro"
    When the "ChatGPT" companion for "Jordan Parent" attempts to mark "Ball" packed for "Sam" on checklist "Match kit"
    Then the action is refused because "the AI companion requires AllCrew Pro"
    When the "ChatGPT" companion for "Jordan Parent" attempts to list open private sessions
    Then the action is refused because "the AI companion requires AllCrew Pro"
    And "Sam" has completed 0 of 2 items on checklist "Match kit"

  Scenario: A coach reads their own organization without AllCrew Pro
    Given "Avery Coach" leads the "Club" organization "Robotics Club"
    And "Blake Coach" leads the "Sports Team" organization "Riverside Soccer"
    And "Avery Coach" schedules a "Competition" named "Regionals" for "Robotics Club" on "2026-05-09" from "10:00" to "14:00" at "Gym"
    And "Avery Coach" has an open private session for "Robotics Club" on "2026-05-04" from "15:00" to "15:45" in "Lab"
    And "Avery Coach" connects the "Claude" AI companion
    When the "Claude" companion for "Avery Coach" reads the schedule for "Robotics Club"
    Then the companion schedule includes the "Competition" "Regionals"
    When the "Claude" companion for "Avery Coach" lists open private sessions
    Then the open private sessions include "2026-05-04" from "15:00" to "15:45" in "Lab" with "Avery Coach"
    And "Avery Coach" does not need the "pro" entitlement
    When the "Claude" companion for "Avery Coach" attempts to read the schedule for "Riverside Soccer"
    Then the action is refused because "that organization is not linked to this account"
    When the "Claude" companion for "Avery Coach" attempts to read the family timeline from "2026-05-01" to "2026-05-31"
    Then the action is refused because "the family timeline belongs to a parent's own children"

  Scenario: A Pro parent reads the family timeline for a date range
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    And "Avery Coach" schedules a "Performance" named "Spring Recital" for "Northstar Dance" on "2026-05-16" from "18:00" to "20:30" at "Main Hall"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" schedules a practice for "Junior Jazz" on "2026-05-02" from "16:00" to "17:30" at "Studio A"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio B"
    And "Jordan Parent" books that session for "Riley" with driver "Jordan Parent"
    And "Jordan Parent" connects the "Claude" AI companion
    When the "Claude" companion for "Jordan Parent" reads the family timeline from "2026-05-04" to "2026-05-04"
    Then the companion timeline is:
      | child | title                            | kind            | date       | start | end   | driver        |
      | Riley | Private session with Avery Coach | private session | 2026-05-04 | 15:00 | 15:45 | Jordan Parent |

  Scenario: A Pro parent checks child and driver conflicts
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" is a coach/leader in "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" schedules a practice for "Junior Jazz" on "2026-05-04" from "16:00" to "17:30" at "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "17:00" to "17:45" in "Studio B"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "17:00" to "17:45" in "Studio A"
    And "Jordan Parent" books the "17:00" to "17:45" session in "Studio B" for "Sam" with driver "Alex Driver"
    And "Jordan Parent" books the "17:00" to "17:45" session in "Studio A" for "Riley" with driver "Alex Driver"
    And "Jordan Parent" connects the "ChatGPT" AI companion
    When the "ChatGPT" companion for "Jordan Parent" checks schedule conflicts from "2026-05-04" to "2026-05-04"
    Then the companion reports a child conflict between "Sam" "Junior Jazz" and "Sam" "Private session with Blake Coach"
    And the companion reports a driver overlap for "Alex Driver"
    And the companion does not report a child conflict for "Riley"

  Scenario: A Pro parent reads unpacked costume items and marks one packed
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with child "Sam"
    And "Avery Coach" creates a "Routine" named "Junior Jazz" in "Northstar Dance"
    And "Avery Coach" assigns "Sam" to "Junior Jazz" as "Center"
    And "Avery Coach" adds a "Costume" checklist "Recital costumes" to routine "Junior Jazz" with items:
      | Jacket |
      | Hat    |
    And "Jordan Parent" connects the "Grok" AI companion
    When the "Grok" companion for "Jordan Parent" reads checklist "Recital costumes" for "Sam"
    Then the companion checklist is a "Costume" checklist
    And "Jacket" is not packed on the companion checklist
    And "Hat" is not packed on the companion checklist
    When the "Grok" companion for "Jordan Parent" marks "Jacket" packed for "Sam" on checklist "Recital costumes"
    And the "Grok" companion for "Jordan Parent" reads checklist "Recital costumes" for "Sam"
    Then "Jacket" is packed on the companion checklist
    And "Hat" is not packed on the companion checklist
    And "Sam" has completed 1 of 2 items on checklist "Recital costumes"

  Scenario: Booking through the companion keeps the coach and the room with the first child
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:45" to "16:30" in "Studio A"
    And "Jordan Parent" connects the "Claude" AI companion
    When the "Claude" companion for "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    Then the session is booked for "Sam"
    And the driver for that session is "Jordan Parent"
    And the session is held in "Studio A" with "Avery Coach"
    When the "Claude" companion for "Jordan Parent" attempts to book the "15:00" to "15:45" session in "Studio A" for "Riley" with driver "Alex Driver"
    Then the action is refused because "the slot is no longer open"
    And the session is booked for "Sam"
    When the "Claude" companion for "Jordan Parent" lists open private sessions
    Then the open private sessions include "2026-05-04" from "15:45" to "16:30" in "Studio A" with "Avery Coach"
    And the open private sessions do not include "2026-05-04" from "15:00" to "15:45" in "Studio A"

  Scenario: The companion refuses a child who is already booked
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" is a coach/leader in "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    And "Jordan Parent" connects the "Claude" AI companion
    When the "Claude" companion for "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    And the "Claude" companion for "Jordan Parent" attempts to book the "15:30" to "16:15" session in "Studio B" for "Sam" with driver "Alex Driver"
    Then the action is refused because "the child is already booked"
    And the session is booked for "Sam"

  Scenario: Overlapping drivers booked through the companion are flagged and kept
    Given "Avery Coach" leads the "Dance/Cheer Studio" organization "Northstar Dance"
    And "Blake Coach" is a coach/leader in "Northstar Dance"
    And "Jordan Parent" has AllCrew Pro
    And "Jordan Parent" is a parent member of "Northstar Dance" with children "Sam" and "Riley"
    And "Avery Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:00" to "15:45" in "Studio A"
    And "Blake Coach" has an open private session for "Northstar Dance" on "2026-05-04" from "15:30" to "16:15" in "Studio B"
    And "Jordan Parent" connects the "Grok" AI companion
    When the "Grok" companion for "Jordan Parent" books the "15:00" to "15:45" session in "Studio A" for "Sam" with driver "Jordan Parent"
    And the "Grok" companion for "Jordan Parent" books the "15:30" to "16:15" session in "Studio B" for "Riley" with driver "Jordan Parent"
    Then both bookings are kept
    And both bookings are flagged for an overlapping driver
