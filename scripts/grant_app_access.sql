-- App service principal: 24ca2940-ddec-4f79-8f10-9eac3d227d55
-- Deployed tables live in the hackathon catalog because the participant cannot grant USE CATALOG
-- on vikash_kumar. Table SELECT/MODIFY were granted to the app service principal.

GRANT SELECT, MODIFY ON TABLE diggibyte_ai_day_hackathon.default.vk_returns_orders TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
GRANT SELECT, MODIFY ON TABLE diggibyte_ai_day_hackathon.default.vk_returns_return_policies TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
GRANT SELECT, MODIFY ON TABLE diggibyte_ai_day_hackathon.default.vk_returns_return_requests TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
GRANT SELECT, MODIFY ON TABLE diggibyte_ai_day_hackathon.default.vk_returns_audit_events TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;

-- Original participant-catalog grants, kept for reference. Catalog USE still requires MANAGE.
-- GRANT USE CATALOG ON CATALOG vikash_kumar TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
-- GRANT USE SCHEMA ON SCHEMA vikash_kumar.returns_desk TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
-- GRANT SELECT, MODIFY ON TABLE vikash_kumar.returns_desk.orders TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
-- GRANT SELECT, MODIFY ON TABLE vikash_kumar.returns_desk.return_policies TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
-- GRANT SELECT, MODIFY ON TABLE vikash_kumar.returns_desk.return_requests TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
-- GRANT SELECT, MODIFY ON TABLE vikash_kumar.returns_desk.audit_events TO `24ca2940-ddec-4f79-8f10-9eac3d227d55`;
