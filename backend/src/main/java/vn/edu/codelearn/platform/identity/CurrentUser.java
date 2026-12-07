package vn.edu.codelearn.platform.identity;

public interface CurrentUser {

    long id();

    long idForRestrictedAction();

    Actor actor();

    record Actor(long id, boolean admin) {}
}
