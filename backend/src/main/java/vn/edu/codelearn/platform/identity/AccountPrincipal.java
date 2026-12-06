package vn.edu.codelearn.platform.identity;

import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.userdetails.User;

final class AccountPrincipal extends User {

    private static final long serialVersionUID = 1L;
    private final long credentialVersion;

    AccountPrincipal(Account account) {
        super(
                account.email(),
                account.passwordHash(),
                AuthorityUtils.createAuthorityList("ROLE_" + account.role().name()));
        credentialVersion = account.credentialVersion();
    }

    long credentialVersion() {
        return credentialVersion;
    }
}
