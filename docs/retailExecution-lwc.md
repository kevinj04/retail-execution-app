# `retailExecution` LWC Developer Notes

This document describes the current `retailExecution` Lightning Web Component so another agent can safely extend or refactor it.

## Purpose

The component is a small account-level retail visit workflow:

- It renders on a Lightning record page.
- It reads the current record's `Account.Name`.
- It loads the most recent `Store_Visit__c` for that account.
- It lets a user start a new visit with `Check In`.
- During an active draft visit, it captures a few visit fields.
- It saves the visit by inserting a new `Store_Visit__c` record on `Check-Out`.

The component is currently optimized for use on an `Account` record page, even though the metadata only declares the generic `lightning__RecordPage` target.

## Files

- [force-app/main/default/lwc/retailExecution/retailExecution.js](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.js)
- [force-app/main/default/lwc/retailExecution/retailExecution.html](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.html)
- [force-app/main/default/lwc/retailExecution/retailExecution.js-meta.xml](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.js-meta.xml)
- [force-app/main/default/classes/RetailExecutionController.cls](/home/kevin/projects/retail-execution-app/force-app/main/default/classes/RetailExecutionController.cls)

## Data Dependencies

### Current page context

The component expects Salesforce to provide `recordId` and assumes that record is an `Account`.

`retailExecution.js` uses `getRecord` with:

- `Account.Name`

If this component is placed on a non-Account record page, the `getRecord` wire and the Apex query pattern will not match the intended use case.

### Custom object fields

The component reads or writes these `Store_Visit__c` fields:

- `Account__c`
- `Check_In__c`
- `Check_Out__c`
- `Shelf_Condition__c`
- `Promotional_Display_Count__c`
- `Spoke_To_Manager__c`
- `Name` (read-only display)

### Picklist metadata

The shelf condition combobox is driven from UI API metadata:

- Object: `Store_Visit__c`
- Field: `Shelf_Condition__c`
- Record type source: `defaultRecordTypeId` from `getObjectInfo`

If record types or picklist restrictions change, the combobox options will change automatically.

## Runtime Flow

### 1. Initial load

On render, the component wires:

- `getRecord` for the account name
- `getLastVisit(accountId)` for the latest visit
- `getObjectInfo(Store_Visit__c)` and then `getPicklistValues(...)`

Relevant derived getters:

- `accountName`: current account's name
- `lastVisitDisplay`: formatted check-in date for the last visit, or `No recorded visits.`
- `lastVisitName`: record `Name` of the last visit
- `shelfOptions`: combobox options

### 2. Idle state

When `isCheckedIn === false`, the HTML shows:

- store name
- last visit summary
- optional last visit link if a record exists
- `Check In` button

If the user clicks the last visit link, the component copies the wired visit into `draftVisit` and opens a simple read-only detail panel by setting `isViewingVisit = true`.

### 3. Draft visit state

When the user clicks `Check In`, `handleCheckIn()` creates an in-memory draft object:

- `Account__c = recordId`
- `Check_In__c = now`
- `Shelf_Condition__c = null`
- `Promotional_Display_Count__c = null`
- `Spoke_To_Manager__c = false`

No server write happens at check-in time. The visit exists only in component state until checkout.

The draft UI allows editing:

- `Shelf_Condition__c`
- `Promotional_Display_Count__c`
- `Spoke_To_Manager__c`

`handleFieldChange()` updates `draftVisit` generically using each input's `name`.

### 4. Save

When the user clicks `Check-Out`, `handleCheckout()`:

1. sets `draftVisit.Check_Out__c` to the current timestamp
2. calls `saveVisit({ visit: this.draftVisit })`
3. shows a success toast
4. clears the draft state
5. refreshes the last-visit wire with `refreshApex`

The Apex method currently performs a plain `insert`.

## Client State Model

The client uses three top-level mutable properties:

- `isCheckedIn`: whether the component is in draft-entry mode
- `draftVisit`: either the active unsaved visit or a shallow copy of the last visit for read-only display
- `isViewingVisit`: whether the read-only visit detail panel is open

Important detail: `draftVisit` is used for two different purposes:

- unsaved active visit data
- copied data from the last saved visit for viewing

That reuse is convenient but easy to break during future changes. If the UI becomes more complex, splitting this into separate objects would reduce coupling.

## Apex Contract

### `getLastVisit(Id accountId)`

Defined in [RetailExecutionController.cls](/home/kevin/projects/retail-execution-app/force-app/main/default/classes/RetailExecutionController.cls).

Current behavior:

- returns `null` if `accountId` is null
- queries one `Store_Visit__c`
- orders by `Name DESC NULLS LAST`
- returns fields needed by the component

Important limitation:

- The query uses `ORDER BY Name DESC`, not visit date.
- If `Name` is not chronologically sortable, "last visit" may not actually be the latest visit.

If another agent is improving correctness, ordering should likely be based on `Check_In__c DESC` or another explicit business field.

### `saveVisit(Store_Visit__c visit)`

Current behavior:

- returns `null` if the argument is null
- inserts the provided record
- returns the inserted record id

There is no validation or enrichment in Apex beyond standard Salesforce validation rules.

## Current UI Behavior and Constraints

### Display formatting

- The "last visit" summary shows a localized date only.
- The "checked in" summary shows a localized date and time.
- The view panel renders raw field values for visit details.

Because the detail panel prints raw datetime field values, those values may look less polished than the summary getters.

### Layout

The HTML currently uses:

- `lightning-card`
- `lightning-combobox`
- `lightning-input`
- `lightning-button`
- inline `style` attributes for width and spacing

There is no component-specific CSS file yet. Styling is minimal and partly inline.

## Known Gaps and Risks

These are the main implementation details another agent should evaluate before building on top of this component.

### 1. "Last visit" ordering is probably wrong

`getLastVisit()` sorts by `Name`, not by `Check_In__c` or `CreatedDate`.

Impact:

- the UI can display the wrong record as the last visit
- the "view last visit" panel may show an older visit

### 2. Check-in is not persisted until checkout

If the user refreshes the page or navigates away after `Check In` but before `Check-Out`, the in-progress visit is lost.

Impact:

- no durable active-visit concept
- no recovery of partially entered work

### 3. The component assumes Account context

`recordId` is treated as an account id and the UI API import is `Account.Name`.

Impact:

- adding the component to another record page type will likely fail functionally

### 4. No loading or disabled states

There is no spinner, no disabled buttons during save, and no explicit wire error rendering.

Impact:

- users get weak feedback on slow orgs or failures
- duplicate clicks are possible during async save

### 5. `draftVisit` mixes viewing and editing concerns

The same property backs both:

- active draft entry
- copied last-visit view state

Impact:

- future changes can accidentally cross wires between these modes

### 6. Raw error handling is minimal

The save path shows a toast using `err.body.message` or `err.message`, but there is no structured normalization for LDS/Apex/UI API errors.

## Safe Extension Points

Another agent can reasonably extend the component in these areas:

- Replace "last visit" sorting logic in Apex.
- Add validation before `saveVisit`.
- Persist check-in earlier, then update the same record on checkout.
- Add more `Store_Visit__c` fields to the draft form.
- Separate read-only visit viewing state from editable draft state.
- Add a CSS file and remove inline styles.
- Add loading, error, and disabled UI states.
- Restrict the component to Account pages more explicitly in metadata or make it truly generic.

## Suggested Development Priorities

If the goal is to make this production-ready, a sensible order is:

1. Fix `getLastVisit()` ordering.
2. Add tests for Apex and LWC behavior.
3. Add loading/error/save-in-progress states.
4. Decide whether check-in should insert immediately or remain client-only.
5. Refactor state so viewing and editing do not share `draftVisit`.

## Testing Notes

There are currently no test files in this repo for:

- Apex controller behavior
- LWC Jest behavior

If another agent starts development, tests should cover at least:

- no prior visit
- multiple visits with non-sequential names
- check-in creates correct draft defaults
- numeric field coercion in `handleFieldChange()`
- successful checkout refreshes the last-visit wire
- failed checkout shows an error toast

## Short Change Map

When changing behavior, these files are the likely edit points:

- LWC client logic: [retailExecution.js](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.js)
- LWC template: [retailExecution.html](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.html)
- record-page exposure and metadata: [retailExecution.js-meta.xml](/home/kevin/projects/retail-execution-app/force-app/main/default/lwc/retailExecution/retailExecution.js-meta.xml)
- server query/save behavior: [RetailExecutionController.cls](/home/kevin/projects/retail-execution-app/force-app/main/default/classes/RetailExecutionController.cls)
