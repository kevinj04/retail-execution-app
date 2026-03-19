public with sharing class RetailExecutionController {
    @AuraEnabled(cacheable=true)
    public static Store_Visit__c getLastVisit(Id accountId) {
        if (accountId == null) return null;
        List<Store_Visit__c> recs = [
            SELECT Id, Check_In__c
            FROM Store_Visit__c
            WHERE Account__c = :accountId
            ORDER BY Name DESC NULLS LAST
            LIMIT 1
        ];
        return recs.isEmpty() ? null : recs[0];
    }

    @AuraEnabled
    public static Id saveVisit(Store_Visit__c visit) {
        if (visit == null) return null;
        insert visit;
        return visit.Id;
    }
}
