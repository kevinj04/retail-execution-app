import { LightningElement, api, wire } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';
import NAME_FIELD from '@salesforce/schema/Account.Name';
import getLastVisit from '@salesforce/apex/RetailExecutionController.getLastVisit';
import saveVisit from '@salesforce/apex/RetailExecutionController.saveVisit';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { getObjectInfo, getPicklistValues } from 'lightning/uiObjectInfoApi';
import STORE_VISIT_OBJECT from '@salesforce/schema/Store_Visit__c';
import SHELF_FIELD from '@salesforce/schema/Store_Visit__c.Shelf_Condition__c';

export default class RetailExecution extends LightningElement {
	@api recordId;

	isCheckedIn = false;
	draftVisit = null;
	isViewingVisit = false;

	@wire(getObjectInfo, { objectApiName: STORE_VISIT_OBJECT })
	objectInfo;

	@wire(getPicklistValues, { recordTypeId: '$recordTypeId', fieldApiName: SHELF_FIELD })
	shelfPicklist;

	get recordTypeId() {
		return this.objectInfo && this.objectInfo.data ? this.objectInfo.data.defaultRecordTypeId : null;
	}

	get shelfOptions() {
		return this.shelfPicklist && this.shelfPicklist.data ? this.shelfPicklist.data.values : [];
	}

	@wire(getRecord, { recordId: '$recordId', fields: [NAME_FIELD] })
	account;

	@wire(getLastVisit, { accountId: '$recordId' })
	lastVisitResult;

	get accountName() {
		return this.account && this.account.data ? this.account.data.fields.Name.value : '';
	}

	get lastVisitDisplay() {
		const lv = this.lastVisitResult && this.lastVisitResult.data;
		if (!lv || !lv.Check_In__c) {
			return 'No recorded visits.';
		}
		const d = new Date(lv.Check_In__c);
		return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
	}

	get lastVisitName() {
		const lv = this.lastVisitResult && this.lastVisitResult.data;
		return lv && lv.Name ? lv.Name : '';
	}

	handleShowVisit() {
		const lv = this.lastVisitResult && this.lastVisitResult.data;
		if (!lv) return;
		// create a shallow copy for viewing
		this.draftVisit = { ...lv };
		this.isViewingVisit = true;
	}

	handleCloseView() {
		this.isViewingVisit = false;
		this.draftVisit = null;
	}

	get checkedInDisplay() {
		if (this.isCheckedIn && this.draftVisit && this.draftVisit.Check_In__c) {
			const d = new Date(this.draftVisit.Check_In__c);
			return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' });
		}
		return this.lastVisitDisplay;
	}

	handleCheckIn() {
		const now = new Date().toISOString();
		this.isCheckedIn = true;
		this.draftVisit = {
			Account__c: this.recordId,
			Check_In__c: now,
			Shelf_Condition__c: null,
			Promotional_Display_Count__c: null,
			Spoke_To_Manager__c: false
		};
	}

	handleFieldChange(e) {
		const name = e.target.name;
		let value;
		if (e.target.type === 'checkbox') {
			value = e.target.checked;
		} else if (e.detail && e.detail.value !== undefined) {
			value = e.detail.value;
		} else {
			value = e.target.value;
		}
		if (e.target.type === 'number') value = value === '' ? null : Number(value);
		this.draftVisit = { ...this.draftVisit, [name]: value };
	}

	handleCancel() {
		this.isCheckedIn = false;
		this.draftVisit = null;
	}

	handleCheckout() {
		if (!this.draftVisit) return;
		this.draftVisit.Check_Out__c = new Date().toISOString();
		saveVisit({ visit: this.draftVisit })
			.then(() => {
				this.dispatchEvent(new ShowToastEvent({ title: 'Success', message: 'Visit saved', variant: 'success' }));
				this.isCheckedIn = false;
				this.draftVisit = null;
				return refreshApex(this.lastVisitResult);
			})
			.catch((err) => {
				this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: err.body ? err.body.message : err.message, variant: 'error' }));
			});
	}
}
