package vn.edu.codelearn.platform.identity;

import org.springframework.stereotype.Component;

@Component
public class AccountSessions {

    public static final String CREDENTIAL_VERSION =
            AccountSessions.class.getName() + ".credentialVersion";

    private final AccountRepository accounts;

    AccountSessions(AccountRepository accounts) {
        this.accounts = accounts;
    }

    public boolean isCurrent(String email, long credentialVersion) {
        return accounts.findCredentialVersion(email)
                .filter(version -> version == credentialVersion)
                .isPresent();
    }
}
